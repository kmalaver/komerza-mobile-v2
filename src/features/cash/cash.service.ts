import { api } from "@/shared/api/api-client";
import { ApiError } from "@/shared/api/api-error";

/**
 * Opening and closing the cash: online-only, the user waits. The API changes
 * the server; the new state reaches the device through sync, and the guards
 * in (paired)/_layout.tsx react to the local row.
 */
export interface CashService {
  open(): Promise<void>;
  close(): Promise<void>;
}

export const cashService: CashService = {
  async open() {
    try {
      await api.post("/cash/mobile/open-cash");
    } catch (error) {
      // Opened already (another try, or the web): just wait for the sync.
      if (error instanceof ApiError && error.code === "cash.already_open") return;
      throw error;
    }
  },
  async close() {
    try {
      await api.post("/cash/mobile/close-cash");
    } catch (error) {
      if (error instanceof ApiError && error.code === "cash.already_closed") return;
      throw error;
    }
  },
};
