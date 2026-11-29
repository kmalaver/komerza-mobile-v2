import type { NewSale } from "./new-sale-schema";
import { dummySalesRepository } from "./sales.repository.dummy";
import type { Sale, SaleListItem } from "./sales.types";

/**
 * Data access for loans. The only layer that knows where they live: today an
 * in-memory dummy; next, the synced local DB (Drizzle over PowerSync), where
 * writes are queued and uploaded by PowerSync.
 *
 * Rules for implementations:
 * - Speak in app types (`Sale`), never DB rows; map at this boundary.
 * - Generate ids on the device (UUIDv7) so a retried upload can't duplicate.
 * - Multi-table writes go in one transaction, so they upload together.
 * - Don't invalidate queries: the DB change listener does it.
 */
export interface SalesRepository {
  list(): Promise<SaleListItem[]>;
  getById(id: string): Promise<Sale | null>;
  create(input: NewSale): Promise<{ id: string }>;
}

// TODO: swap for the Drizzle implementation once the local DB exists.
export const salesRepository: SalesRepository = dummySalesRepository;
