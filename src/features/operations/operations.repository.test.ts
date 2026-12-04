import { eq } from "drizzle-orm";

import { unitCash, unitCashMovementFiles, unitCashMovements } from "@/shared/db/schema";
import { resetTestDb, testDb } from "@/shared/testing/test-db";
import { cancelPhotoUploads, insertPhotoFiles } from "@/shared/uploads/photo-files";

import { operationsRepository as repo } from "./operations.repository";
import type { MovementInput } from "./operations.types";

// A real in-memory SQLite behind the app's schema (see test-db.ts); the rest is native.
jest.mock("@/shared/db/database", () => ({ db: jest.requireActual("@/shared/testing/test-db").testDb }));
jest.mock("@powersync/drizzle-driver", () => ({ DrizzleAppSchema: class {} }));
jest.mock("@/shared/uploads/upload-queue", () => ({ kickUploads: jest.fn() }));
/** Photo copies a failed write threw away (discardOnFailure). */
const mockDiscarded: unknown[] = [];
jest.mock("@/shared/uploads/photo-files", () => ({
  discardOnFailure: jest.fn(async (uploads: unknown[], write: () => Promise<unknown>) => {
    try {
      return await write();
    } catch (error) {
      mockDiscarded.push(...uploads);
      throw error;
    }
  }),
  cancelPhotoUploads: jest.fn(async () => {}),
  preparePhotos: jest.fn(async (uris: string[], folder: string) => uris.map((uri) => ({ id: uri, remotePath: `org/${folder}/${uri}`, mime: "image/webp", size: 1 }))),
  insertPhotoFiles: jest.fn(async (_tx: unknown, uploads: unknown[], insertRow: (upload: unknown) => Promise<unknown>) => {
    for (const upload of uploads) await insertRow(upload);
  }),
  fileRow: (upload: { remotePath: string }, now: string) => ({ id: `file-${upload.remotePath}`, file_path: upload.remotePath, metadata: "{}", created_at: now }),
  resolveFiles: jest.fn(async () => []),
}));

const CASH = "cash1";
const NOW = new Date().toISOString();

const input = (over: Partial<MovementInput> = {}): MovementInput => ({
  category: "expense",
  movementTypeId: "t1",
  amount: 100,
  comments: "",
  newPhotos: [],
  removedFileIds: [],
  ...over,
});

beforeEach(async () => {
  resetTestDb();
  mockDiscarded.length = 0;
  jest.mocked(cancelPhotoUploads).mockClear();
  await testDb.insert(unitCash).values({ id: CASH, opened_at: NOW });
  await testDb.insert(unitCashMovements).values({ id: "m1", cash_id: CASH, type: "outcome", category: "expense", amount: 100, created_at: NOW });
  await testDb.insert(unitCashMovementFiles).values([
    { id: "keep", movement_id: "m1", file_path: "a", created_at: NOW },
    { id: "drop", movement_id: "m1", file_path: "b", created_at: NOW },
  ]);
});

const filesOf = async (movementId: string) =>
  (await testDb.select().from(unitCashMovementFiles).where(eq(unitCashMovementFiles.movement_id, movementId))).map((file) => file.file_path).sort();

describe("movement photos", () => {
  it("removes the photos taken out, and their pending uploads, and adds the new ones (OPS-35)", async () => {
    await repo.updateMovement("m1", input({ removedFileIds: ["drop"], newPhotos: ["c.webp"] }));

    expect(await filesOf("m1")).toEqual(["a", "org/movements/c.webp"]);
    expect(cancelPhotoUploads).toHaveBeenCalledWith(expect.anything(), [{ path: "b" }]);
  });

  it("deletes the files with the movement, and their pending uploads (LI-174)", async () => {
    await repo.deleteMovement("m1");

    expect(await testDb.select().from(unitCashMovements)).toEqual([]);
    expect(await filesOf("m1")).toEqual([]);
    expect(cancelPhotoUploads).toHaveBeenCalledWith(expect.anything(), [{ path: "a" }, { path: "b" }]);
  });

  it("deletes the photo copies of a write that fails, leaving nothing behind", async () => {
    jest.mocked(insertPhotoFiles).mockRejectedValueOnce(new Error("disk full"));

    await expect(repo.createMovement(input({ newPhotos: ["c.webp"] }))).rejects.toThrow("disk full");

    expect(await testDb.select().from(unitCashMovements)).toHaveLength(1);
    expect(mockDiscarded).toEqual([expect.objectContaining({ remotePath: "org/movements/c.webp" })]);
  });

  it("deletes the photo copies of an expense request that fails", async () => {
    jest.mocked(insertPhotoFiles).mockRejectedValueOnce(new Error("disk full"));

    await expect(repo.createExpenseRequest(input({ newPhotos: ["c.webp"] }))).rejects.toThrow("disk full");

    expect(mockDiscarded).toEqual([expect.objectContaining({ remotePath: "org/pre_movements/c.webp" })]);
  });
});
