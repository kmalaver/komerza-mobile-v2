import { syncRejections, uploadQueue } from "@/shared/db/schema";
import { resetTestDb, testDb } from "@/shared/testing/test-db";

import { syncRepository } from "./sync.repository";

jest.mock("@/shared/db/database", () => ({
  db: jest.requireActual("@/shared/testing/test-db").testDb,
  powersync: { getUploadQueueStats: async () => ({ count: 4 }) },
}));
jest.mock("@powersync/drizzle-driver", () => ({ DrizzleAppSchema: class {} }));

/** URIs of the files on "disk". */
const mockFiles = new Set<string>();
jest.mock("expo-file-system", () => {
  const join = (parts: (string | { uri: string })[]) => parts.map((part) => (typeof part === "string" ? part : part.uri)).join("/");
  class Directory {
    uri: string;
    constructor(...parts: (string | { uri: string })[]) {
      this.uri = join(parts);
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
  }
  return { Directory, File, Paths: { document: { uri: "file:///app/Documents" } } };
});

const UPLOADS = "file:///app/Documents/uploads";

async function addUpload(id: string, over: Partial<typeof uploadQueue.$inferInsert> = {}) {
  await testDb.insert(uploadQueue).values({
    id,
    remote_path: `org/sales/2026/${id}.webp`,
    local_path: `${id}.webp`,
    mime: "image/webp",
    size: 100,
    state: "queued",
    attempts: 0,
    next_attempt_at: 0,
    created_at: "2026-12-01T10:00:00.000Z",
    ...over,
  });
}

beforeEach(() => {
  resetTestDb();
  mockFiles.clear();
});

describe("getPending", () => {
  it("counts local writes and the photos still queued", async () => {
    await addUpload("queued");
    await addUpload("failed", { state: "failed" });
    await addUpload("done", { state: "done" });

    expect(await syncRepository.getPending()).toEqual({ changes: 4, photos: 1 });
  });
});

describe("listQueuedPhotos", () => {
  it("lists queued and failed photos, oldest first, with the local copy when there is one", async () => {
    await addUpload("newer", { created_at: "2026-12-02T10:00:00.000Z" });
    await addUpload("older", { state: "failed", attempts: 3, last_error: "HTTP 413", created_at: "2026-12-01T10:00:00.000Z" });
    await addUpload("done", { state: "done" });
    await addUpload("canceled", { state: "canceled" });
    mockFiles.add(`${UPLOADS}/older.webp`);

    expect(await syncRepository.listQueuedPhotos()).toEqual([
      {
        id: "older",
        uri: `${UPLOADS}/older.webp`,
        size: 100,
        state: "failed",
        attempts: 3,
        lastError: "HTTP 413",
        createdAt: "2026-12-01T10:00:00.000Z",
      },
      expect.objectContaining({ id: "newer", uri: null, state: "queued" }),
    ]);
  });
});

describe("listIssues", () => {
  it("merges refused changes and failed photos, newest first", async () => {
    await testDb.insert(syncRejections).values([
      {
        id: "r1",
        code: "cash_closed",
        message: "La caja está cerrada",
        op_index: 0,
        table_name: "sale_payments",
        row_id: "p1",
        ops: "[]",
        created_at: "2026-12-03T09:00:00.000Z",
      },
      { id: "r2", code: null, message: null, op_index: null, table_name: null, row_id: null, ops: "[]", created_at: "2026-12-01T09:00:00.000Z" },
    ]);
    await addUpload("photo", { state: "failed", last_error: "local file missing", created_at: "2026-12-02T09:00:00.000Z" });
    await addUpload("queued");

    expect(await syncRepository.listIssues()).toEqual([
      {
        kind: "rejected",
        id: "r1",
        code: "cash_closed",
        message: "La caja está cerrada",
        table: "sale_payments",
        rowId: "p1",
        createdAt: "2026-12-03T09:00:00.000Z",
      },
      { kind: "photo", id: "photo", uri: null, lastError: "local file missing", createdAt: "2026-12-02T09:00:00.000Z" },
      { kind: "rejected", id: "r2", code: "unknown", message: "", table: null, rowId: null, createdAt: "2026-12-01T09:00:00.000Z" },
    ]);
  });
});
