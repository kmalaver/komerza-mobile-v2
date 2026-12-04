import { appInfo } from "@/config/app-info";
import { api } from "@/shared/api/api-client";

import type {
  HistoryEntry,
  PaymentFrequency,
  Sale,
  SaleCustomer,
  SaleHistoryPage,
  SaleListItem,
  SaleStatus,
  Semaphore,
} from "./sales.types";

/**
 * Loans the device no longer syncs (finished long ago), as komerza-api builds
 * them (`app/sale/app/history_views.go`). Online only; history-query.ts caches them.
 */
type ApiCustomer = {
  id: string;
  first_name: string;
  last_name: string;
  alias: string | null;
  document_number: string | null;
  consecutive: number | null;
};

type ApiSaleCard = {
  id: string;
  consecutive: number;
  customer: ApiCustomer | null;
  amount: number;
  total: number;
  paid: number;
  installments: number;
  interest_rate: number;
  frequency: PaymentFrequency;
  status: SaleStatus;
  semaphore: Semaphore | null;
  created_at: string | null;
  finished_at: string | null;
};

type ApiHistoryEntry = {
  kind: "payment" | "missed";
  id: string;
  date: string;
  amount: number;
  pending_installments: number;
  pending_balance: number;
  initial: boolean;
  reason: string | null;
  comments: string | null;
};

type ApiSaleDetail = ApiSaleCard & {
  customer_id: string;
  presale_id: string | null;
  cash_id: string | null;
  payment_day: number | null;
  payment_start_date: string | null;
  comments: string;
  last_payment_date: string | null;
  schedule: string[];
  history: ApiHistoryEntry[];
  files: { id: string; path: string }[];
};

function toCustomer(customer: ApiCustomer): SaleCustomer {
  return {
    id: customer.id,
    firstName: customer.first_name,
    lastName: customer.last_name,
    alias: customer.alias,
    documentNumber: customer.document_number,
    consecutive: customer.consecutive,
  };
}

function toListItem(sale: ApiSaleCard): SaleListItem {
  return {
    id: sale.id,
    consecutive: sale.consecutive,
    customer: sale.customer ? toCustomer(sale.customer) : null,
    amount: sale.amount,
    total: sale.total,
    paid: sale.paid,
    installments: sale.installments,
    interestRate: sale.interest_rate,
    frequency: sale.frequency,
    status: sale.status,
    semaphore: sale.semaphore,
    createdInCash: false,
    finishedInCash: false,
    editable: false,
    createdAt: sale.created_at ?? "",
    finishedAt: sale.finished_at,
  };
}

function toHistoryEntry(entry: ApiHistoryEntry): HistoryEntry {
  if (entry.kind === "missed") {
    return { kind: "missed", id: entry.id, date: entry.date, reason: entry.reason, comments: entry.comments };
  }
  return {
    kind: "payment",
    id: entry.id,
    amount: entry.amount,
    date: entry.date,
    pendingInstallments: entry.pending_installments,
    pendingBalance: entry.pending_balance,
    initial: entry.initial,
  };
}

export const salesHistoryService = {
  async fetchCustomerSales(customerId: string, cursor: string | null): Promise<SaleHistoryPage> {
    const page = await api.get<{ items: ApiSaleCard[] | null; next_cursor: string | null }>("/sales/mobile/history/customer-sales", {
      query: { customer_id: customerId, cursor: cursor ?? undefined },
    });
    return { items: (page.items ?? []).map(toListItem), nextCursor: page.next_cursor };
  },

  async fetchSale(id: string): Promise<Sale> {
    const sale = await api.get<ApiSaleDetail>("/sales/mobile/history/sale", { query: { id } });
    return {
      ...toListItem(sale),
      customerId: sale.customer_id,
      presaleId: sale.presale_id,
      cashId: sale.cash_id,
      inOpenCash: false,
      paymentDay: sale.payment_day,
      paymentStartDate: sale.payment_start_date,
      comments: sale.comments,
      lastPaymentDate: sale.last_payment_date,
      schedule: sale.schedule ?? [],
      history: (sale.history ?? []).map(toHistoryEntry),
      // Same URL resolveFiles gives a file the device has no local copy of.
      files: (sale.files ?? []).map((file) => ({ id: file.id, uri: `${appInfo.mediaUrl}/${file.path}`, removable: false })),
      remote: true,
    };
  },
};
