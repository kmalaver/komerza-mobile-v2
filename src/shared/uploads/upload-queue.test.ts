import { onlineManager } from "@tanstack/react-query";

import { uploadQueue } from "@/shared/db/schema";
import type { Tx } from "@/shared/db/database";
import { resetTestDb, testDb } from "@/shared/testing/test-db";

import { cancelUploads, getLocalFile, retryAllUploads } from "./upload-queue";
import { startUploadWorker } from "./upload-worker";

jest.mock("@/shared/db/database", () => ({ db: jest.requireActual("@/shared/testing/test-db").testDb }));
jest.mock("@powersync/drizzle-driver", () => ({ DrizzleAppSchema: class {} }));
jest.mock("@/config/app-info", () => ({ appInfo: { apiUrl: "https://api.test", mediaUrl: "https://media.test" } }));

/** URIs of the files on "disk". */
const mockFiles = new Set<string>();
jest.mock("expo-file-system", () => {
  const join = (parts: (string | { uri: string })[]) => parts.map((part) => (typeof part === "string" ? part : part.uri)).join("/");
  class Directory {
    uri: string;
    constructor(...parts: (string | { uri: string })[]) {
      this.uri = join(parts);
    }
    get exists() {
      return true;
    }
  }
  class File {
    uri: string;
    constructor(...parts: (string | { uri: string })[]) {
      this.uri = join(parts);
    }
    get exists() {
      return mockFiles.has(this.uri);
    }
    delete() {
      mockFiles.delete(this.uri);
    }
  }
  return { Directory, File, Paths: { document: { uri: "file:///app-now/Documents" } } };
});

const UPLOADS = "file:///app-now/Documents/uploads";

async function addRow(id: string, over: Partial<typeof uploadQueue.$inferInsert> = {}) {
  await testDb.insert(uploadQueue).values({
    id,
    remote_path: `org/sales/2026/${id}.webp`,
    local_path: `${id}.webp`,
    mime: "image/webp",
    size: 1,
    state: "queued",
    attempts: 0,
    next_attempt_at: 0,
    created_at: new Date().toISOString(),
    ...over,
  });
}

const stateOf = async () => Object.fromEntries((await testDb.select().from(uploadQueue)).map((row) => [row.id, row.state]));

beforeEach(() => {
  resetTestDb();
  mockFiles.clear();
});

describe("getLocalFile", () => {
  it("finds the file by name in today's uploads folder, also for rows that kept an older full path", async () => {
    // iOS moves the app's folder on updates: the stored path of an older row no longer exists as is.
    await addRow("old", { local_path: "file:///app-before/Documents/uploads/old.webp" });
    await addRow("new");
    mockFiles.add(`${UPLOADS}/old.webp`);
    mockFiles.add(`${UPLOADS}/new.webp`);

    expect(await getLocalFile("org/sales/2026/old.webp")).toBe(`${UPLOADS}/old.webp`);
    expect(await getLocalFile("org/sales/2026/new.webp")).toBe(`${UPLOADS}/new.webp`);
  });

  it("is null once the file is gone", async () => {
    await addRow("gone");
    expect(await getLocalFile("org/sales/2026/gone.webp")).toBeNull();
  });
});

describe("cancelUploads", () => {
  it("cancels the uploads not done yet of removed photos, and leaves the rest", async () => {
    await addRow("queued");
    await addRow("failed", { state: "failed" });
    await addRow("done", { state: "done", done_at: Date.now() });
    await addRow("other");

    // test-db is drizzle's sqlite-proxy, not PowerSync: same API, different result type.
    await testDb.transaction((tx) =>
      cancelUploads(tx as unknown as Tx, ["org/sales/2026/queued.webp", "org/sales/2026/failed.webp", "org/sales/2026/done.webp"]),
    );

    expect(await stateOf()).toEqual({ queued: "canceled", failed: "canceled", done: "done", other: "queued" });
  });
});

describe("retryAllUploads", () => {
  it("queues failed uploads past the retry limit and makes queued ones due now", async () => {
    await addRow("failed", { state: "failed", failures: 5 });
    await addRow("waiting", { next_attempt_at: Date.now() + 60_000 });
    await addRow("done", { state: "done", done_at: Date.now() });
    await addRow("canceled", { state: "canceled" });

    await retryAllUploads();

    const rows = await testDb.select().from(uploadQueue);
    expect(Object.fromEntries(rows.map((row) => [row.id, [row.state, row.next_attempt_at]]))).toEqual({
      failed: ["queued", 0],
      waiting: ["queued", 0],
      done: ["done", 0],
      canceled: ["canceled", 0],
    });
  });
});

describe("upload worker start", () => {
  beforeEach(() => onlineManager.setOnline(false));
  afterEach(() => onlineManager.setOnline(true));

  async function startAndSettle() {
    const stop = startUploadWorker();
    for (let i = 0; i < 10; i++) await new Promise((resolve) => setImmediate(resolve));
    stop();
  }

  it("queues failed uploads again, up to 3 failures", async () => {
    await addRow("legacy", { state: "failed" });
    await addRow("twice", { state: "failed", failures: 2 });
    await addRow("thrice", { state: "failed", failures: 3 });

    await startAndSettle();

    expect(await stateOf()).toEqual({ legacy: "queued", twice: "queued", thrice: "failed" });
  });

  it("deletes canceled uploads and their files", async () => {
    await addRow("canceled", { state: "canceled" });
    await addRow("queued");
    mockFiles.add(`${UPLOADS}/canceled.webp`);
    mockFiles.add(`${UPLOADS}/queued.webp`);

    await startAndSettle();

    expect(await stateOf()).toEqual({ queued: "queued" });
    expect([...mockFiles]).toEqual([`${UPLOADS}/queued.webp`]);
  });
});
