import type {
  AbstractPowerSyncDatabase,
  CrudTransaction,
  PowerSyncBackendConnector,
  PowerSyncCredentials,
} from "@powersync/react-native";
import { uuidv7 } from "uuidv7";

import { appInfo } from "@/config/app-info";
import { usePairing } from "@/features/pairing/pairing-store";
import { api } from "@/shared/api/api-client";
import { ApiError } from "@/shared/api/api-error";
import { getLanguage } from "@/shared/i18n";

import { classifyBatchResponse } from "./upload-response";

type TokenResponse = { power_sync_url: string; power_sync_token: string };

const UPLOAD_TIMEOUT_MS = 30_000;
/** Per call; a single bigger transaction still goes alone. */
const BATCH_MAX_TRANSACTIONS = 20;
const BATCH_MAX_OPS = 500;
/** Smallest batch after network failures: one transaction (see `shrink`). */
const MAX_SHRINK = BATCH_MAX_TRANSACTIONS;

/**
 * Talks to komerza-api for PowerSync: credentials from the device token, and
 * local writes to the v2 batch upload endpoint (several client transactions
 * per call, each written or rejected on its own; see "v2 upload contract" in
 * sync-plan-v2.md).
 */
export class Connector implements PowerSyncBackendConnector {
  /** Last PowerSync JWT, reused by uploadData (the upload endpoint needs it). */
  private credentials: PowerSyncCredentials | null = null;
  /**
   * Divides the batch limits. Doubles on each network failure (a big batch
   * over a slow link would time out on every retry and never get through),
   * back to 1 after a call that went through.
   */
  private shrink = 1;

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
    const batch: CrudTransaction[] = [];
    let opCount = 0;
    const maxTransactions = Math.max(1, Math.floor(BATCH_MAX_TRANSACTIONS / this.shrink));
    const maxOps = Math.max(1, Math.floor(BATCH_MAX_OPS / this.shrink));
    for await (const tx of database.getCrudTransactions()) {
      batch.push(tx);
      opCount += tx.crud.length;
      if (batch.length >= maxTransactions || opCount >= maxOps) break;
    }
    if (batch.length === 0) return;

    const credentials = this.credentials ?? (await this.fetchCredentials());
    if (!credentials) throw new Error("No PowerSync credentials");

    const transactions = batch.map((tx) => ({
      ops: tx.crud.map((entry) => ({
        op: entry.op,
        table: entry.table,
        id: entry.id,
        data: entry.opData ?? {},
      })),
    }));

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), UPLOAD_TIMEOUT_MS);
    let response: Response;
    try {
      response = await fetch(`${appInfo.apiUrl}/powersync/v2/upload-batch`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "Accept-Language": getLanguage(),
          "X-PowerSync-Token": credentials.token,
        },
        body: JSON.stringify({ transactions }),
        signal: controller.signal,
      });
    } catch (error) {
      // Timeout or no network: the next try sends less (resends are idempotent).
      this.shrink = Math.min(MAX_SHRINK, this.shrink * 2);
      throw error;
    } finally {
      clearTimeout(timer);
    }
    this.shrink = 1;

    // An expired JWT: drop it so the next attempt fetches a fresh one.
    if (response.status === 401) this.credentials = null;

    let body: unknown = null;
    try {
      body = await response.json();
    } catch {
      // not JSON: classified as retry below
    }

    const outcome = classifyBatchResponse(response.status, body, batch.length);
    if (outcome.kind === "retry") throw new Error(`Upload failed: ${outcome.reason}`);

    for (const [i, result] of outcome.outcomes.entries()) {
      if (result.kind !== "rejected") continue;
      await database.execute(
        `INSERT INTO sync_rejections (id, code, message, op_index, table_name, row_id, ops, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          uuidv7(),
          result.code,
          result.message,
          result.opIndex,
          result.table,
          result.id,
          JSON.stringify(transactions[i].ops),
          new Date().toISOString(),
        ],
      );
    }
    // Completes this transaction and every one before it.
    await batch[outcome.outcomes.length - 1].complete();
    if (outcome.retry) throw new Error("Upload stopped: the rest is retried later");
  }
}

export const connector = new Connector();
