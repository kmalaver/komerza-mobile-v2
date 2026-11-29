import dayjs from "dayjs";

import { invalidateTables } from "@/shared/data/invalidate-tables";
import { delay } from "@/shared/dev/delay";

import type { SalesRepository } from "./sales.repository";
import type { Sale } from "./sales.types";

/**
 * In-memory stand-in for the local DB, so screens and hooks can be built
 * before PowerSync. Behaves like the real one where it matters: small
 * latency, device-generated ids, and a change event after each write.
 * Lost on reload.
 */
const sales: Sale[] = [
  seed("1", "María Fernanda López", 500_000, 20, "daily", 3),
  seed("2", "Carlos Andrés Gómez", 1_200_000, 12, "weekly", 10),
  seed("3", "Luz Marina Restrepo", 800_000, 4, "monthly", 25),
];

/** Local SQLite reads take a few ms; enough to see loading states. */
const LATENCY_MS = 60;

let nextId = sales.length + 1;

export const dummySalesRepository: SalesRepository = {
  async list() {
    await delay(LATENCY_MS);
    return [...sales]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(({ id, customerName, amount, installments, frequency, createdAt }) => ({
        id,
        customerName,
        amount,
        installments,
        frequency,
        createdAt,
      }));
  },

  async getById(id) {
    await delay(LATENCY_MS);
    return sales.find((sale) => sale.id === id) ?? null;
  },

  async create(input) {
    await delay(LATENCY_MS);
    // TODO: UUIDv7 in the real implementation.
    const id = String(nextId++);
    sales.push({
      ...input,
      id,
      cityId: input.cityId ?? null,
      createdAt: new Date().toISOString(),
    });
    // What PowerSync's change listener will do for the real DB.
    invalidateTables(["sales"]);
    return { id };
  },
};

function seed(
  id: string,
  customerName: string,
  amount: number,
  installments: number,
  frequency: Sale["frequency"],
  daysAgo: number,
): Sale {
  const createdAt = dayjs().subtract(daysAgo, "day");
  return {
    id,
    customerName,
    documentNumber: `10${id}2345678`,
    phone: undefined,
    cityId: null,
    amount,
    installments,
    frequency,
    firstPaymentDate: createdAt.add(1, "day").format("YYYY-MM-DD"),
    createdAt: createdAt.toISOString(),
  };
}
