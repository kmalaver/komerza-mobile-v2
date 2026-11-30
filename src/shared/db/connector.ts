import type {
  AbstractPowerSyncDatabase,
  PowerSyncBackendConnector,
  PowerSyncCredentials,
} from "@powersync/react-native";
import { uuidv7 } from "uuidv7";

import { appInfo } from "@/config/app-info";
import { usePairing } from "@/features/pairing/pairing-store";
import { api } from "@/shared/api/api-client";
import { ApiError } from "@/shared/api/api-error";
import { getLanguage } from "@/shared/i18n";

import { classifyUploadResponse } from "./upload-response";

type TokenResponse = { power_sync_url: string; power_sync_token: string };

const UPLOAD_TIMEOUT_MS = 30_000;

/**
 * Talks to komerza-api for PowerSync: credentials from the device token, and
 * local writes to the v2 upload endpoint (one client transaction per call;
 * see "v2 upload contract" in sync-plan-v2.md).
 */
export class Connector implements PowerSyncBackendConnector {
  /** Last PowerSync JWT, reused by uploadData (the upload endpoint needs it). */
  private credentials: PowerSyncCredentials | null = null;

  async fetchCredentials(): Promise<PowerSyncCredentials | null> {
    const token = usePairing.getState().token;
    if (!token) return null;

    try {
      const res = await api.post<TokenResponse>("/powersync/token", {
        token,
        app_version: appInfo.version,
        locale: getLanguage(),
      });
      this.credentials = { endpoint: res.power_sync_url, token: res.power_sync_token };
      return this.credentials;
    } catch (error) {
      // Only this code means the device must pair again; any other failure is
      // temporary (PowerSync retries) and must never unpair.
      if (error instanceof ApiError && error.code === "invalid_token") {
        await usePairing.getState().unpair();
        return null;
      }
      throw error;
    }
  }

  async uploadData(database: AbstractPowerSyncDatabase): Promise<void> {
    const tx = await database.getNextCrudTransaction();
    if (!tx) return;

    const credentials = this.credentials ?? (await this.fetchCredentials());
    if (!credentials) throw new Error("No PowerSync credentials");

    const ops = tx.crud.map((entry) => ({
      op: entry.op,
      table: entry.table,
      id: entry.id,
      data: entry.opData ?? {},
    }));

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), UPLOAD_TIMEOUT_MS);
    let response: Response;
    try {
      response = await fetch(`${appInfo.apiUrl}/powersync/v2/upload-data`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "Accept-Language": getLanguage(),
          "X-PowerSync-Token": credentials.token,
        },
        body: JSON.stringify({ ops }),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }

    // An expired JWT: drop it so the next attempt fetches a fresh one.
    if (response.status === 401) this.credentials = null;

    let body: unknown = null;
    try {
      body = await response.json();
    } catch {
      // not JSON: classified as retry below
    }

    const outcome = classifyUploadResponse(response.status, body);
    if (outcome.kind === "retry") throw new Error(`Upload failed: ${outcome.reason}`);

    if (outcome.kind === "rejected") {
      await database.execute(
        `INSERT INTO sync_rejections (id, code, message, op_index, table_name, row_id, ops, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          uuidv7(),
          outcome.code,
          outcome.message,
          outcome.opIndex,
          outcome.table,
          outcome.id,
          JSON.stringify(ops),
          new Date().toISOString(),
        ],
      );
    }
    await tx.complete();
  }
}

export const connector = new Connector();
