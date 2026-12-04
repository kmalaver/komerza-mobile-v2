import { DrizzleAppSchema } from "@powersync/drizzle-driver";
import { index, integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

/**
 * Local DB schema. Synced tables match the v2 stream columns exactly
 * (komerza-api `.server/powersync/config/sync-config.yaml`); a column missing
 * there is just null here. Tenant columns (org_id, unit_id, advisor_id,
 * sync_unit_id) are not synced and never uploaded, except `units.org_id`,
 * which file paths need offline.
 *
 * Conventions: ids and dates are text (ISO), booleans and counts integer,
 * money and coordinates real, JSON as text.
 */

// --- v2_device -------------------------------------------------------------

export const units = sqliteTable("units", {
  id: text("id").primaryKey(),
  org_id: text("org_id"),
  name: text("name"),
  unit_number: text("unit_number"),
  country_id: integer("country_id"),
  city_id: integer("city_id"),
  timezone: text("timezone"),
  is_active: integer("is_active"),
  /** Money (loan limit), not a count. */
  sales_limit: real("sales_limit"),
  daily_spending_amount_limit: real("daily_spending_amount_limit"),
  daily_spending_quantity_limit: integer("daily_spending_quantity_limit"),
  payment_frequencies_config: text("payment_frequencies_config"),
  custom_payment_frequencies: integer("custom_payment_frequencies"),
  work_days: text("work_days"),
  allow_sale_renewal: integer("allow_sale_renewal"),
  auto_open_cash: integer("auto_open_cash"),
  advance_days: integer("advance_days"),
  on_time_days: integer("on_time_days"),
  near_late_days: integer("near_late_days"),
  late_days: integer("late_days"),
  device_synced: integer("device_synced"),
  can_edit_customer: integer("can_edit_customer"),
});

export const devices = sqliteTable("devices", {
  id: text("id").primaryKey(),
  password: text("password"),
});

export const salesAdvisors = sqliteTable("sales_advisors", {
  id: text("id").primaryKey(),
  first_name: text("first_name"),
  second_name: text("second_name"),
  first_last_name: text("first_last_name"),
  second_last_name: text("second_last_name"),
  document_type_id: text("document_type_id"),
  document_number: text("document_number"),
  phone_number: text("phone_number"),
  email: text("email"),
});

/**
 * Only the unit's last cash syncs, open or closed: it stays (with its v2_cash
 * data) while closed, so a reopen downloads nothing again. Open = no closed_at.
 */
export const unitCash = sqliteTable("unit_cash", {
  id: text("id").primaryKey(),
  cash_number: integer("cash_number"),
  business_date: text("business_date"),
  opened_at: text("opened_at"),
  closed_at: text("closed_at"),
  initial_amount: real("initial_amount"),
});

// --- v2_catalogs -----------------------------------------------------------

export const documentTypes = sqliteTable("document_types", {
  id: text("id").primaryKey(),
  country_id: integer("country_id"),
  name: text("name"),
  code: text("code"),
});

export const movementTypes = sqliteTable("movement_types", {
  id: text("id").primaryKey(),
  name: text("name"),
  category: text("category"),
  is_active: integer("is_active"),
  /** Null: offered in every country. */
  country_id: integer("country_id"),
});

export const unpaymentReasons = sqliteTable("unpayment_reasons", {
  id: text("id").primaryKey(),
  name: text("name"),
  is_active: integer("is_active"),
});

// --- v2_portfolio ----------------------------------------------------------

export const sales = sqliteTable(
  "sales",
  {
    id: text("id").primaryKey(),
    consecutive: integer("consecutive"),
    customer_id: text("customer_id"),
    presale_id: text("presale_id"),
    is_renewal: integer("is_renewal"),
    amount: real("amount"),
    payment_frequency: text("payment_frequency"),
    installments_count: integer("installments_count"),
    interest_rate: real("interest_rate"),
    total_amount: real("total_amount"),
    seller_id: text("seller_id"),
    comments: text("comments"),
    is_active: integer("is_active"),
    paid_amount: real("paid_amount"),
    initial_paid_amount: real("initial_paid_amount"),
    payment_start_date: text("payment_start_date"),
    payment_day: integer("payment_day"),
    status: text("status"),
    cash_id: text("cash_id"),
    movement_id: text("movement_id"),
    route_order: integer("route_order"),
    stored_semaphore_days: integer("stored_semaphore_days"),
    created_at: text("created_at"),
    updated_at: text("updated_at"),
    finished_at: text("finished_at"),
  },
  (t) => [
    index("sales_customer_id_idx").on(t.customer_id),
    index("sales_status_idx").on(t.status),
    index("sales_cash_id_idx").on(t.cash_id),
  ],
);

export const customers = sqliteTable("customers", {
  id: text("id").primaryKey(),
  consecutive: integer("consecutive"),
  document_type_id: text("document_type_id"),
  document_number: text("document_number"),
  first_name: text("first_name"),
  last_name: text("last_name"),
  alias: text("alias"),
  birth_date: text("birth_date"),
  email: text("email"),
  phone_number: text("phone_number"),
  city_id: integer("city_id"),
  neighborhood: text("neighborhood"),
  address: text("address"),
  comments: text("comments"),
  is_active: integer("is_active"),
  identity_locked_fields: text("identity_locked_fields"),
  created_at: text("created_at"),
  updated_at: text("updated_at"),
});

export const salePayments = sqliteTable(
  "sale_payments",
  {
    id: text("id").primaryKey(),
    sale_id: text("sale_id"),
    movement_id: text("movement_id"),
    cash_id: text("cash_id"),
    amount: real("amount"),
    payment_date: text("payment_date"),
    payment_method: text("payment_method"),
    consecutive: integer("consecutive"),
  },
  (t) => [
    index("sale_payments_sale_id_idx").on(t.sale_id),
    index("sale_payments_cash_id_idx").on(t.cash_id),
    // "Paid in this cash" joins payments to the cash's movements.
    index("sale_payments_movement_id_idx").on(t.movement_id),
  ],
);

export const saleUnpayments = sqliteTable(
  "sale_unpayments",
  {
    id: text("id").primaryKey(),
    sale_id: text("sale_id"),
    reason_id: text("reason_id"),
    cash_id: text("cash_id"),
    comments: text("comments"),
    latitude: real("latitude"),
    longitude: real("longitude"),
    consecutive: integer("consecutive"),
    created_at: text("created_at"),
  },
  (t) => [index("sale_unpayments_sale_id_idx").on(t.sale_id), index("sale_unpayments_cash_id_idx").on(t.cash_id)],
);

export const saleFiles = sqliteTable(
  "sale_files",
  {
    id: text("id").primaryKey(),
    sale_id: text("sale_id"),
    file_path: text("file_path"),
    metadata: text("metadata"),
    created_at: text("created_at"),
  },
  (t) => [index("sale_files_sale_id_idx").on(t.sale_id)],
);

export const customerFiles = sqliteTable(
  "customer_files",
  {
    id: text("id").primaryKey(),
    customer_id: text("customer_id"),
    file_path: text("file_path"),
    metadata: text("metadata"),
    created_at: text("created_at"),
  },
  (t) => [index("customer_files_customer_id_idx").on(t.customer_id)],
);

export const customerReferences = sqliteTable(
  "customer_references",
  {
    id: text("id").primaryKey(),
    customer_id: text("customer_id"),
    name: text("name"),
    email: text("email"),
    phone_number: text("phone_number"),
    city_id: integer("city_id"),
    address: text("address"),
    comments: text("comments"),
    created_at: text("created_at"),
    updated_at: text("updated_at"),
  },
  (t) => [index("customer_references_customer_id_idx").on(t.customer_id)],
);

// --- v2_cash (last cash only; leaves the device when the next one opens) ----
// The *_files tables are scoped by a cash_id the server copies from the
// parent; it isn't synced (the parent row has it).

export const cashSnapshots = sqliteTable("cash_snapshots", {
  id: text("id").primaryKey(),
  cash_id: text("cash_id"),
  /** JSON array of sale ids. */
  expected_sales_to_collect: text("expected_sales_to_collect"),
  expected_collection_amount: real("expected_collection_amount"),
});

export const unitCashMovements = sqliteTable(
  "unit_cash_movements",
  {
    id: text("id").primaryKey(),
    cash_id: text("cash_id"),
    advisor_id: text("advisor_id"),
    user_id: text("user_id"),
    type: text("type"),
    category: text("category"),
    movement_type_id: text("movement_type_id"),
    description: text("description"),
    amount: real("amount"),
    latitude: real("latitude"),
    longitude: real("longitude"),
    consecutive: integer("consecutive"),
    created_at: text("created_at"),
  },
  (t) => [index("unit_cash_movements_cash_id_idx").on(t.cash_id)],
);

export const preMovements = sqliteTable(
  "pre_movements",
  {
    id: text("id").primaryKey(),
    cash_id: text("cash_id"),
    advisor_id: text("advisor_id"),
    type: text("type"),
    movement_type_id: text("movement_type_id"),
    description: text("description"),
    amount: real("amount"),
    latitude: real("latitude"),
    longitude: real("longitude"),
    status: text("status"),
    reject_reason: text("reject_reason"),
    reviewed_by: text("reviewed_by"),
    reviewed_at: text("reviewed_at"),
    created_at: text("created_at"),
    updated_at: text("updated_at"),
  },
  (t) => [index("pre_movements_cash_id_idx").on(t.cash_id)],
);

export const paymentApprovals = sqliteTable(
  "payment_approvals",
  {
    id: text("id").primaryKey(),
    cash_id: text("cash_id"),
    sale_id: text("sale_id"),
    status: text("status"),
    code: text("code"),
    count: integer("count"),
    amount: real("amount"),
    is_used: integer("is_used"),
    reviewed_by: text("reviewed_by"),
    reviewed_at: text("reviewed_at"),
    reject_reason: text("reject_reason"),
    created_at: text("created_at"),
    updated_at: text("updated_at"),
  },
  (t) => [index("payment_approvals_sale_id_idx").on(t.sale_id)],
);

export const presales = sqliteTable(
  "presales",
  {
    id: text("id").primaryKey(),
    cash_id: text("cash_id"),
    consecutive: integer("consecutive"),
    customer_id: text("customer_id"),
    is_renewal: integer("is_renewal"),
    amount: real("amount"),
    payment_frequency: text("payment_frequency"),
    installments_count: integer("installments_count"),
    interest_rate: real("interest_rate"),
    total_amount: real("total_amount"),
    seller_id: text("seller_id"),
    comments: text("comments"),
    payment_start_date: text("payment_start_date"),
    payment_day: integer("payment_day"),
    status: text("status"),
    reject_reason: text("reject_reason"),
    reviewed_by: text("reviewed_by"),
    reviewed_at: text("reviewed_at"),
    created_at: text("created_at"),
    updated_at: text("updated_at"),
  },
  (t) => [index("presales_customer_id_idx").on(t.customer_id)],
);

export const presaleFiles = sqliteTable(
  "presale_files",
  {
    id: text("id").primaryKey(),
    presale_id: text("presale_id"),
    file_path: text("file_path"),
    metadata: text("metadata"),
    created_at: text("created_at"),
  },
  (t) => [index("presale_files_presale_id_idx").on(t.presale_id)],
);

export const preMovementFiles = sqliteTable(
  "pre_movement_files",
  {
    id: text("id").primaryKey(),
    pre_movement_id: text("pre_movement_id"),
    file_path: text("file_path"),
    metadata: text("metadata"),
    created_at: text("created_at"),
  },
  (t) => [index("pre_movement_files_pre_movement_id_idx").on(t.pre_movement_id)],
);

export const unitCashMovementFiles = sqliteTable(
  "unit_cash_movement_files",
  {
    id: text("id").primaryKey(),
    movement_id: text("movement_id"),
    file_path: text("file_path"),
    metadata: text("metadata"),
    created_at: text("created_at"),
  },
  (t) => [index("unit_cash_movement_files_movement_id_idx").on(t.movement_id)],
);

// --- insert only (uploaded, never kept or downloaded) -----------------------

/**
 * Where and when an operation (sale, presale, payment, unpayment) was made.
 * Write it in the same transaction as its operation. The server fills
 * org/unit/advisor/device from the token and skips invalid captures
 * (komerza-api docs/geolocation).
 */
export const geoEvents = sqliteTable("geo_events", {
  id: text("id").primaryKey(),
  /** sale | presale | payment | unpayment */
  event_type: text("event_type").notNull(),
  ref_id: text("ref_id").notNull(),
  sale_id: text("sale_id"),
  customer_id: text("customer_id"),
  /** ok | low_accuracy | denied | services_off | unavailable | error */
  status: text("status").notNull(),
  latitude: real("latitude"),
  longitude: real("longitude"),
  accuracy_m: real("accuracy_m"),
  is_mocked: integer("is_mocked"),
  captured_at: text("captured_at"),
  occurred_at: text("occurred_at").notNull(),
});

// --- local only (never uploaded) --------------------------------------------

/** Client transactions the v2 upload endpoint rejected; kept so the user can see them. */
export const syncRejections = sqliteTable("sync_rejections", {
  id: text("id").primaryKey(),
  code: text("code"),
  message: text("message"),
  op_index: integer("op_index"),
  table_name: text("table_name"),
  row_id: text("row_id"),
  /** JSON of the whole rejected transaction. */
  ops: text("ops"),
  created_at: text("created_at"),
});

export type UploadState = "queued" | "done" | "failed" | "canceled";

/**
 * Files going to S3; see src/shared/uploads. Once uploaded a row is `done` and
 * its local file is kept a few days (screens show it offline), then deleted.
 */
export const uploadQueue = sqliteTable(
  "upload_queue",
  {
    id: text("id").primaryKey(),
    remote_path: text("remote_path").notNull(),
    local_path: text("local_path").notNull(),
    mime: text("mime").notNull(),
    size: integer("size").notNull(),
    state: text("state").$type<UploadState>().notNull(),
    attempts: integer("attempts").notNull(),
    /** Times it ended `failed`; the worker queues it again on start while under MAX_FAILURES. Null on older rows. */
    failures: integer("failures"),
    /** Epoch ms. */
    next_attempt_at: integer("next_attempt_at").notNull(),
    last_error: text("last_error"),
    created_at: text("created_at").notNull(),
    /** Epoch ms; set when uploaded. */
    done_at: integer("done_at"),
  },
  (t) => [
    index("upload_queue_remote_path_idx").on(t.remote_path),
    index("upload_queue_state_idx").on(t.state, t.next_attempt_at),
  ],
);

export const drizzleSchema = {
  units,
  devices,
  salesAdvisors,
  unitCash,
  documentTypes,
  movementTypes,
  unpaymentReasons,
  sales,
  customers,
  salePayments,
  saleUnpayments,
  saleFiles,
  customerFiles,
  customerReferences,
  cashSnapshots,
  unitCashMovements,
  preMovements,
  paymentApprovals,
  presales,
  presaleFiles,
  preMovementFiles,
  unitCashMovementFiles,
  geoEvents: { tableDefinition: geoEvents, options: { insertOnly: true } },
  syncRejections: { tableDefinition: syncRejections, options: { localOnly: true } },
  uploadQueue: { tableDefinition: uploadQueue, options: { localOnly: true } },
};

export const appSchema = new DrizzleAppSchema(drizzleSchema);
