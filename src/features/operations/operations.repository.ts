import { and, asc, desc, eq, inArray, isNotNull, isNull, or } from "drizzle-orm";
import { uuidv7 } from "uuidv7";

import { LocalWriteError } from "@/shared/data/local-write-error";
import { db } from "@/shared/db/database";
import {
  movementTypes,
  preMovementFiles,
  preMovements,
  unitCash,
  unitCashMovementFiles,
  unitCashMovements,
  units,
} from "@/shared/db/schema";
import { getT } from "@/shared/i18n";
import { cancelPhotoUploads, discardOnFailure, fileRow, insertPhotoFiles, preparePhotos, resolveFiles } from "@/shared/uploads/photo-files";
import { kickUploads } from "@/shared/uploads/upload-queue";

import { directionFor, toReviewStatus, toShownCategory } from "./operations.logic";
import type {
  ExpenseRequest,
  ExpenseRequestListItem,
  ExpenseUsage,
  Movement,
  MovementCategory,
  MovementInput,
  MovementListItem,
  MovementType,
} from "./operations.types";

/**
 * Manual cash movements and expense requests of the open cash, in the synced
 * local DB. Writes upload through PowerSync; the server checks again that the
 * cash is open and, for requests, sends the office's verdict back by sync.
 *
 * - Speaks app types; rows are mapped here.
 * - New ids are UUIDv7; a row, its file rows and their uploads share one transaction.
 * - No invalidation: the DB change listener does it.
 */
export interface OperationsRepository {
  /** Movements of the open cash with a type (payments excluded), newest first (OPS-01). */
  listMovements(): Promise<MovementListItem[]>;
  /** Null when it doesn't exist or isn't in the open cash. */
  getMovement(id: string): Promise<Movement | null>;
  /** Active types of a category for the unit's country (or any country), by name (OPS-16). */
  listMovementTypes(category: MovementCategory): Promise<MovementType[]>;
  /** Sum and count of the open cash's expenses (OPS-21). Requests don't count (OPS-31). */
  getExpenseUsage(): Promise<ExpenseUsage>;
  listExpenseRequests(): Promise<ExpenseRequestListItem[]>;
  getExpenseRequest(id: string): Promise<ExpenseRequest | null>;
  createMovement(input: MovementInput): Promise<{ id: string }>;
  /** Only amount, comments, type and photos: the server refuses other changes. */
  updateMovement(id: string, input: MovementInput): Promise<void>;
  deleteMovement(id: string): Promise<void>;
  createExpenseRequest(input: MovementInput): Promise<{ id: string }>;
}

export const operationsRepository: OperationsRepository = {
  async listMovements() {
    const cashId = await currentCashId();
    if (cashId === null) return [];
    const rows = await db
      .select({ movement: movementColumns, typeName: movementTypes.name, typeCategory: movementTypes.category })
      .from(unitCashMovements)
      .leftJoin(movementTypes, eq(movementTypes.id, unitCashMovements.movement_type_id))
      .where(and(eq(unitCashMovements.cash_id, cashId), isNotNull(unitCashMovements.movement_type_id)))
      .orderBy(desc(unitCashMovements.created_at));
    return rows.map(toMovementListItem);
  },

  async getMovement(id) {
    const cashId = await currentCashId();
    if (cashId === null) return null;
    const [row] = await db
      .select({ movement: movementColumns, typeName: movementTypes.name, typeCategory: movementTypes.category })
      .from(unitCashMovements)
      .leftJoin(movementTypes, eq(movementTypes.id, unitCashMovements.movement_type_id))
      .where(and(eq(unitCashMovements.id, id), eq(unitCashMovements.cash_id, cashId)))
      .limit(1);
    if (!row) return null;
    const files = await db
      .select({ id: unitCashMovementFiles.id, path: unitCashMovementFiles.file_path })
      .from(unitCashMovementFiles)
      .where(eq(unitCashMovementFiles.movement_id, id))
      .orderBy(asc(unitCashMovementFiles.created_at));
    return { ...toMovementListItem(row), files: await resolveFiles(files) };
  },

  async listMovementTypes(category) {
    const [unit] = await db.select({ countryId: units.country_id }).from(units).limit(1);
    const country = unit?.countryId ?? null;
    const rows = await db
      .select({ id: movementTypes.id, name: movementTypes.name })
      .from(movementTypes)
      .where(
        and(
          eq(movementTypes.category, category),
          eq(movementTypes.is_active, 1),
          country === null
            ? isNull(movementTypes.country_id)
            : or(isNull(movementTypes.country_id), eq(movementTypes.country_id, country)),
        ),
      )
      .orderBy(asc(movementTypes.name));
    return rows.map((row) => ({ id: row.id, name: row.name ?? "" }));
  },

  async getExpenseUsage() {
    const cashId = await currentCashId();
    if (cashId === null) return { amount: 0, count: 0 };
    const rows = await db
      .select({ amount: unitCashMovements.amount })
      .from(unitCashMovements)
      .innerJoin(movementTypes, eq(movementTypes.id, unitCashMovements.movement_type_id))
      .where(and(eq(unitCashMovements.cash_id, cashId), eq(movementTypes.category, "expense")));
    return { amount: rows.reduce((sum, row) => sum + (row.amount ?? 0), 0), count: rows.length };
  },

  async listExpenseRequests() {
    const cashId = await currentCashId();
    if (cashId === null) return [];
    const rows = await db
      .select({ request: requestColumns, typeName: movementTypes.name, typeCategory: movementTypes.category })
      .from(preMovements)
      .leftJoin(movementTypes, eq(movementTypes.id, preMovements.movement_type_id))
      .where(eq(preMovements.cash_id, cashId))
      .orderBy(desc(preMovements.created_at));
    return rows.map(toExpenseRequestListItem);
  },

  async getExpenseRequest(id) {
    const cashId = await currentCashId();
    if (cashId === null) return null;
    const [row] = await db
      .select({ request: requestColumns, typeName: movementTypes.name, typeCategory: movementTypes.category })
      .from(preMovements)
      .leftJoin(movementTypes, eq(movementTypes.id, preMovements.movement_type_id))
      .where(and(eq(preMovements.id, id), eq(preMovements.cash_id, cashId)))
      .limit(1);
    if (!row) return null;
    const files = await db
      .select({ id: preMovementFiles.id, path: preMovementFiles.file_path })
      .from(preMovementFiles)
      .where(eq(preMovementFiles.pre_movement_id, id))
      .orderBy(asc(preMovementFiles.created_at));
    return { ...toExpenseRequestListItem(row), files: await resolveFiles(files) };
  },

  async createMovement(input) {
    const cashId = await requireOpenCash();
    // File copies can't be part of the transaction; discardOnFailure deletes them if it fails.
    const uploads = await preparePhotos(input.newPhotos, "movements");
    const id = uuidv7();
    const now = new Date().toISOString();
    await discardOnFailure(uploads, () =>
      db.transaction(async (tx) => {
        await tx.insert(unitCashMovements).values({
          id,
          cash_id: cashId,
          type: directionFor(input.category),
          category: input.category,
          movement_type_id: input.movementTypeId,
          description: input.comments,
          amount: input.amount,
          created_at: now,
        });
        await insertPhotoFiles(tx, uploads, (upload) =>
          tx.insert(unitCashMovementFiles).values({ ...fileRow(upload, now), movement_id: id }),
        );
      }),
    );
    kickUploads();
    return { id };
  },

  async updateMovement(id, input) {
    const cashId = await requireOpenCash();
    await requireMovementInCash(id, cashId);
    const uploads = await preparePhotos(input.newPhotos, "movements");
    const now = new Date().toISOString();
    await discardOnFailure(uploads, () =>
      db.transaction(async (tx) => {
        await tx
          .update(unitCashMovements)
          .set({ description: input.comments, amount: input.amount, movement_type_id: input.movementTypeId })
          .where(eq(unitCashMovements.id, id));
        if (input.removedFileIds.length > 0) {
          const removed = and(eq(unitCashMovementFiles.movement_id, id), inArray(unitCashMovementFiles.id, input.removedFileIds));
          await cancelPhotoUploads(tx, await tx.select({ path: unitCashMovementFiles.file_path }).from(unitCashMovementFiles).where(removed));
          await tx.delete(unitCashMovementFiles).where(removed);
        }
        await insertPhotoFiles(tx, uploads, (upload) =>
          tx.insert(unitCashMovementFiles).values({ ...fileRow(upload, now), movement_id: id }),
        );
      }),
    );
    kickUploads();
  },

  async deleteMovement(id) {
    const cashId = await requireOpenCash();
    await requireMovementInCash(id, cashId);
    // Files first, so none is left pointing at a missing movement (LI-174).
    await db.transaction(async (tx) => {
      const files = eq(unitCashMovementFiles.movement_id, id);
      await cancelPhotoUploads(tx, await tx.select({ path: unitCashMovementFiles.file_path }).from(unitCashMovementFiles).where(files));
      await tx.delete(unitCashMovementFiles).where(files);
      await tx.delete(unitCashMovements).where(eq(unitCashMovements.id, id));
    });
  },

  async createExpenseRequest(input) {
    const cashId = await requireOpenCash();
    const uploads = await preparePhotos(input.newPhotos, "pre_movements");
    const id = uuidv7();
    const now = new Date().toISOString();
    await discardOnFailure(uploads, () =>
      db.transaction(async (tx) => {
        // No category column: the movement type carries it.
        await tx.insert(preMovements).values({
          id,
          cash_id: cashId,
          type: directionFor(input.category),
          movement_type_id: input.movementTypeId,
          description: input.comments,
          amount: input.amount,
          // The server sets it again; the office's verdict comes back by sync.
          status: "pending",
          created_at: now,
          updated_at: now,
        });
        await insertPhotoFiles(tx, uploads, (upload) =>
          tx.insert(preMovementFiles).values({ ...fileRow(upload, now), pre_movement_id: id }),
        );
      }),
    );
    kickUploads();
    return { id };
  },
};

// TODO: this is used in many places, add some cache
async function currentCashId(): Promise<string | null> {
  // the last cash syncs even when closed
  const [cash] = await db.select({ id: unitCash.id }).from(unitCash).where(isNull(unitCash.closed_at)).limit(1);
  return cash?.id ?? null;
}

async function requireOpenCash(): Promise<string> {
  const cashId = await currentCashId();
  if (cashId === null) throw new LocalWriteError("cash.not_open", getT().operations.errors.noOpenCash);
  return cashId;
}

/** Only the open cash's movements can change (OPS-12/33); only that cash is on the device anyway. */
async function requireMovementInCash(id: string, cashId: string) {
  const [row] = await db
    .select({ cashId: unitCashMovements.cash_id })
    .from(unitCashMovements)
    .where(eq(unitCashMovements.id, id))
    .limit(1);
  if (!row) throw new LocalWriteError("movement.not_found", getT().operations.errors.notFound);
  if (row.cashId !== cashId) throw new LocalWriteError("movement.other_cash", getT().operations.errors.otherCash);
}

/** Only what the app types use. */
const movementColumns = {
  id: unitCashMovements.id,
  category: unitCashMovements.category,
  movement_type_id: unitCashMovements.movement_type_id,
  description: unitCashMovements.description,
  amount: unitCashMovements.amount,
  created_at: unitCashMovements.created_at,
};

const requestColumns = {
  id: preMovements.id,
  movement_type_id: preMovements.movement_type_id,
  description: preMovements.description,
  amount: preMovements.amount,
  status: preMovements.status,
  reject_reason: preMovements.reject_reason,
  created_at: preMovements.created_at,
};

type TypeColumns = { typeName: string | null; typeCategory: string | null };

function toMovementListItem({
  movement,
  typeName,
  typeCategory,
}: TypeColumns & { movement: Pick<typeof unitCashMovements.$inferSelect, keyof typeof movementColumns> }): MovementListItem {
  return {
    id: movement.id,
    ...toShownCategory(movement.category ?? typeCategory),
    movementTypeId: movement.movement_type_id ?? "",
    movementTypeName: typeName,
    amount: movement.amount ?? 0,
    comments: movement.description ?? "",
    createdAt: movement.created_at ?? "",
  };
}

function toExpenseRequestListItem({
  request,
  typeName,
  typeCategory,
}: TypeColumns & { request: Pick<typeof preMovements.$inferSelect, keyof typeof requestColumns> }): ExpenseRequestListItem {
  return {
    id: request.id,
    category: toShownCategory(typeCategory).category,
    movementTypeId: request.movement_type_id ?? "",
    movementTypeName: typeName,
    amount: request.amount ?? 0,
    comments: request.description ?? "",
    createdAt: request.created_at ?? "",
    status: toReviewStatus(request.status),
    rejectReason: request.reject_reason,
  };
}
