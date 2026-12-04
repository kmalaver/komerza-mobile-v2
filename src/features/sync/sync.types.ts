/** What the device still has to send. */
export type SyncPending = {
  /** Local writes (PowerSync upload queue). */
  changes: number;
  /** Photos waiting to upload (not the failed ones). */
  photos: number;
};

/** Space the app's data takes on the device, in bytes. */
export type SyncStorage = {
  database: number;
  /** Photo copies on the device: pending ones and those uploaded in the last few days. */
  photos: number;
  pendingChanges: number;
};

export type QueuedPhoto = {
  id: string;
  /** The local copy; null when the file is gone. */
  uri: string | null;
  size: number;
  state: "queued" | "failed";
  attempts: number;
  lastError: string | null;
  createdAt: string;
};

/** Something that didn't reach the server: a change it refused, or a photo that failed. */
export type SyncIssue =
  | {
      kind: "rejected";
      id: string;
      code: string;
      /** The server's message, in the device's language. */
      message: string;
      /** The table of the refused row (`sales`, `sale_payments`…). */
      table: string | null;
      rowId: string | null;
      createdAt: string;
    }
  | { kind: "photo"; id: string; uri: string | null; lastError: string | null; createdAt: string };

export interface SyncRepository {
  getPending(): Promise<SyncPending>;
  getStorage(): Promise<SyncStorage>;
  listQueuedPhotos(): Promise<QueuedPhoto[]>;
  listIssues(): Promise<SyncIssue[]>;
}
