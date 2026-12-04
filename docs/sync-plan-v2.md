# PowerSync for komerza-mobile-v2: plan and progress

Replaces `sync-plan.md` (kept for history). Its decisions still hold except where
**Changes vs. sync-plan.md** says otherwise. Server work lives in `komerza-api`, branch
`feat/powersync-v2` (one `wip` commit, the rest staged, not pushed, no PR).

## Context

`komerza-mobile-v2` is the rewrite of `komerza-mobile` (v1), built to use less CPU, RAM
and network. It has routing, guards (`/sync` → `/unlock` → `/cash-closed` → `(app)`),
the React Query data layer and `invalidateTables`, but no local DB yet.

Both apps share one PowerSync service (prod `journeyapps/powersync-service:1.25.0`).
v2 gets its own streams and upload endpoint next to the legacy ones; legacy is removed
when v1 is retired.

## Decisions

1. **The device holds the active portfolio only.** History (finished sales, past
   cashes, past presales) is online-only.
2. **Customers are not scoped:** every customer of the unit syncs (the largest prod unit
   has about 400). No `customers.sync_unit_id`, no `customers_index` table.
3. **Sales are scoped with a flag, not a copied id:** `sales.should_sync` (default true)
   plus the stream filtering on `unit_id`, so it can't drift on transfers.
4. **The portfolio is keyed by unit**, so it persists across cashes and only deltas
   download. Only cash-scoped data (snapshot, movements, expense requests, approvals,
   presales and their files) depends on the open cash.
5. **`sale_installments` is not synced to v2.** The app computes the dates from the
   sale row with the server's rule (see "Installment rule"). The server keeps the table
   for the semaphore, reports and expected collection, and creates the rows for v2
   sales.
6. **v2 upload endpoint with structured rejections**, never silent drops. One PowerSync
   client transaction per call.

7. **All v2 streams share one priority** (2026-11-30). Checkpoints then apply whole,
   so the open `unit_cash` row lands together with its cash data and the portfolio.
   The app gates the tabs on that row: synced at least once ⇒ works offline and on slow
   networks; a new or reopened cash blocks with a progress bar until it arrives.

### Changes vs. sync-plan.md

- No `customers.sync_unit_id`, no `customers_index`, no customer eviction (decision 2).
- Sales use `should_sync`, not `sales.sync_unit_id` (decision 3).
- `sale_installments` is not in the v2 streams; the app computes them (decision 5).
- The eviction schedule already exists: `.github/workflows/nullify-sync-unit-id.yml`
  (weekly). We added a per-unit run after cash close.
- `.server/powersync/config/config.yml` was **not** updated. The user reverted it on
  purpose (it holds a plaintext API token). Only `sync-config.yaml` has the v2 streams.

## History (online): data the device no longer syncs

The standard for showing what left the sync (today: loans finished long ago, see
`evict_finished_sales`):

- **Server-built views**, one device endpoint per view under the feature's `/mobile`
  group, scoped to the device's unit and to what the device doesn't sync. The app only
  renames keys. Loans: `GET /sales/mobile/history/customer-sales?customer_id=&cursor=`
  (pages of 20, opaque cursor) and `GET /sales/mobile/history/sale?id=`
  (`app/sale/app/history.go`, views in `history_views.go`).
- **Cache in MMKV** (`src/shared/history/`): `historyQueryOptions` /
  `historyInfiniteQueryOptions` show the cached copy at once (offline too), ask the
  server when stale and online, and keep the copy on errors. Paged lists cache their
  first page only. Wiped on unpair.
- **Times:** fresh 5 min (`HISTORY_STALE_MS`): past that, an open asks the server again
  while the cached copy shows. An entry lives 7 days since last used, at most 100
  entries (least recently used go first).
- **The device's data wins:** a history entry shows only when the synced data doesn't
  have that id (a reopened loan syncs again).

## Installment rule (the app must copy it exactly)

Server source of truth: `komerza-api/app/sale/app/installments.go`.

- **Start day (`scheduleStart`):** the `payment_start_date` calendar date, taken as is
  (never converted between timezones). If it's null: the day after `created_at`, in the
  **unit's timezone** (`units.timezone`). Fall back to `America/Bogota` when it's empty
  or invalid (`unitLocation`).
- **Dates (`CalculateInstallmentDates`):** uses only the start's calendar day.
  - daily: every day from the start.
  - weekly / biweekly with `payment_day` 0–6 (Sun–Sat): first occurrence of that weekday
    on or after the start (biweekly skips to the following week if it's within 7 days),
    then every 7 / 14 days.
  - biweekly with `payment_day` > 6: the 15th and the 30th (last day for short months).
  - monthly with `payment_day`: that day each month, clamped to the last day; it starts
    next month if the day already passed.
  - monthly without `payment_day`: start + n months.
  - unknown frequency: daily.
- v1 has a TS port in `komerza-mobile/src/utils/installments.ts`. Its date maths is
  equivalent, but its fallback start uses the **phone's** clock and timezone. Port from
  the Go code and reuse the Go tests (`installments_test.go`, `schedule_test.go`) as
  fixtures.
- Prod check (2026-11-30, read-only): 138,983 of 139,094 sales follow the rule. The 111
  that don't (104 are one day early from an old server start-date bug; 25 active) get
  fixed by `cmd/regenerate-off-rule-installments` (pending, see Deploy).
- Details and risks: `komerza-api/docs/powersync-v2/FECHAS-CUOTAS.md`.

## v2 upload contract (for the client connector)

`POST /powersync/v2/upload-data`, header `X-PowerSync-Token`, body
`{ "ops": [{ "op", "table", "id", "data" }] }`: one client transaction, written whole or
rejected whole.

- `200 {status:"ok"}` → `complete()`.
- `200 {status:"rejected", code, message, op_index, table, id}` → store in
  `sync_rejections`, then `complete()`. `message` is translated from `Accept-Language`.
  - Codes: `powersync.not_allowed`, `powersync.not_found`, `powersync.invalid_data`,
    `powersync.cash_closed`, `powersync.sale_has_payments`, `powersync.server_error`.
  - Database errors a retry can't fix are rejections too: refused data (SQLSTATE 22,
    23, P0: `invalid_data`) and server bugs (42: `server_error`, logged as an error
    on the server with the ops). Retrying those would block the queue.
- 5xx or a network error → throw (PowerSync retries). Only temporary failures are 5xx
  (connection, deadlock, lock, shutdown, a panic).

The connector uses the batch form, `POST /powersync/v2/upload-batch`, body
`{ "transactions": [{ "ops": [...] }] }` (queue order, up to 20 transactions or ~500 ops;
`getCrudTransactions()`). The server writes each one in its own DB transaction, exactly
as above, so a rejection only affects its own transaction.

- `200 { results: [<one response as above per transaction>], retry? }`, in order:
  - store the rejected ones in `sync_rejections`, then `complete()` the last transaction
    with a result (that completes every earlier one too).
  - Fewer results than sent: the server stopped there. With `retry: true` the next one
    failed for a temporary reason → throw after completing (PowerSync retries the rest).
    Without it, it ran out of time (~15s) or hit its cap (100) → the rest go in the next
    call.
- 5xx or a network error → nothing was processed: throw.
- `/powersync/v2/upload-data` (one transaction per call) stays for older builds.
- Never send `org_id`, `unit_id`, `advisor_id`, `sync_unit_id` or `should_sync`: the
  server fills them from the token and drops them if sent.
- The device never uploads `sale_installments` (rejected). A new sale's installments
  are created by the server in the same transaction.
- Sales PATCH accepts payment columns (`paid_amount`, `status`, `finished_at`,
  `is_active`, `comments`, `updated_at`) and terms (`amount`, `interest_rate`,
  `total_amount`, `payment_frequency`, `installments_count`, `payment_start_date`,
  `payment_day`):
  - Terms are rejected once the sale has payments (`sale_has_payments`).
  - The amount only changes while the sale's cash is open (`cash_closed`).
  - A schedule change makes the server regenerate the installments.
  - As in v1, an amount change also needs the sale's `unit_cash_movements` PATCH in the
    same transaction.
- Presales, expense requests and payment approvals: `status` is forced to `pending`;
  presales get `cash_id` = the open cash. Writes to a closed cash → `cash_closed`.
- Future timestamps (`created_at`, `updated_at`, `finished_at`, `payment_date`) are
  clamped to now; past ones are kept.
- The per-table whitelist is in `komerza-api/app/powersync/app/upload_v2_tables.go`
  (one function per table).

---

## Done: server (komerza-api, `feat/powersync-v2`)

### Streams: `.server/powersync/config/sync-config.yaml`
- [x] `v2_device` (prio 1): `units`, `devices` (id, password), `sales_advisors`, the
      open `unit_cash` only.
- [x] `v2_catalogs` (prio 1): `document_types` (unit's country), `movement_types`,
      `unpayment_reasons` (not deleted).
- [x] `v2_portfolio` (prio 2): `sales` (`unit_id` + `should_sync`), `customers` (unit,
      not deleted), `sale_payments`, `sale_unpayments`, `sale_files`,
      `customer_references` (by `sync_unit_id`). No `sale_installments`, no `customer_files`
      (the app doesn't show client photos).
- [x] `v2_cash` (prio 2): `cash_snapshots`, `unit_cash_movements`, `pre_movements`,
      `payment_approvals`, `presales` in the open cash; their file tables through inner
      joins.
- [x] All v2 streams are `auto_subscribe: false`, with explicit columns and no tenant
      columns.
- [x] Validated on a local PowerSync 1.25.0 against the dev DB (`valid: true`, joins
      accepted). Re-validated only by YAML after later edits (installments removed).

### Schema: `db/migrations/20261130120000_v2_sync_scoping.sql` (edit this one; branch not merged)
- [x] `sales.should_sync boolean NOT NULL DEFAULT true` + partial index
      `(unit_id) WHERE should_sync`.
- [x] `presales.cash_id` (FK `unit_cash`) + index, backfilled from the cash open when
      each presale was created.
- [x] SQL function `evict_finished_sales(p_unit_id uuid DEFAULT NULL)`: sales finished
      more than 7 days ago outside the open cash → `should_sync = false` and children
      `sync_unit_id = NULL`. The migration runs it once.

### Eviction and should_sync
- [x] `db/scripts/nullify_sync_unit_id.sql` calls `evict_finished_sales()` (the weekly
      GitHub Action).
- [x] `app/sale/app/evict.go` `EvictFinishedSales(unit)` is called after cash close
      (`app/cash/app/open-close.go`).
- [x] `restoreSaleRelatedSyncUnitID` (`activate-sale.go`, also used by payments) sets
      `should_sync = true`.

### v2 upload: `app/powersync/app/upload_v2.go`, `upload_v2_tables.go`
- [x] Endpoint, op helpers (`only`, `refInUnit`, `cashIsOpen`, `setOpenCash`, `byUnit`,
      `byParent`, `inOpenCash`, `put`/`patch`/`del`).
- [x] Idempotent PUT (upsert that never takes over another unit's row).
- [x] The open cash is read once and locked `FOR SHARE`.
- [x] Post-commit work shared with the legacy endpoint (`afterUpload` in `upload.go`).
- [x] `InstallmentsMaker` hook, wired in `cmd/api/main.go` to
      `saleService.RegenerateInstallmentsByID`. Used on sale PUT and on sale term edits.
- [x] Sale term edits with the v1 rules (`checkSaleTermsEdit`, row locked `FOR UPDATE`).
- [x] Translations es/en/pt-BR in `app/shared/locale/locales/*/errors.json`
      (`powersync.*`).

### Token: `app/powersync/app/token.go`
- [x] `invalid_token` → 401. v1 keys on the code, not the status, so it's unaffected.
- [x] DB errors and signing failures are 500 without `invalid_token` (the app must not
      unpair on them).
- [x] A device with no unit, org or advisor → 401 `invalid_token`.

### Installments: `app/sale/app/installments.go`, `off_rule_installments.go`
- [x] One rule: `scheduleStart` / `scheduleDates`, unit timezone with Bogota fallback.
      `CalculateInstallmentDates` no longer converts to Bogota.
- [x] Fixes the old bug where web, presale and import sales with a start date began one
      day early (TODO comment on `scheduleStart`).
- [x] `cmd/regenerate-off-rule-installments` (`-dry-run`, `-include-finished`; refuses
      remote DBs without `ALLOW_REMOTE_DB=1`). Not run anywhere yet except a local dry
      run (37).
- [x] Doc: `docs/powersync-v2/FECHAS-CUOTAS.md` (Spanish).

### Tests (all passing at the end of the session)
- [x] `app/powersync/app/upload_v2_test.go`: accept + tenant fill + idempotent resend +
      server installments, whitelist, tenant isolation, cash guards, timestamps, invalid
      data, token 401, sale term edits. Needs `TEST_DB_HOST` (see Verification).
- [x] `app/sale/app/schedule_test.go`, `installments_test.go`: rule, timezones,
      fallback.
- [x] `app/sale/app/stored_semaphore_days_integration_test.go`: eviction (global + one
      unit), `should_sync` restore, off-rule regeneration.
- [x] `task check`: format and vet pass; 19 lint findings remain, all pre-existing in
      orgs, legal and tenant (not ours).

---

## Pending

### Client: komerza-mobile-v2 (sync-plan.md §3–§6, adjusted)
- [x] §3 Packages: `@powersync/react-native`, `@op-engineering/op-sqlite@^18` (the SDK
      peers `<19`), `@powersync/drizzle-driver`, `drizzle-orm`, `uuidv7`,
      `expo-secure-store`, `expo-file-system`. Needs a new dev build.
- [x] `src/shared/db/`: `schema.ts` (v2 stream columns; local-only `sync_rejections` and
      `upload_queue`), `database.ts` (+ `resetLocalData` on unpair), `connector.ts` (v2
      upload contract; response classification in `upload-response.ts`), `streams.ts`
      (7-day ttl, `includeDefaultStreams: false`), `change-listener.ts` →
      `invalidateTables`. `TableName` is derived from the schema.
- [x] Real pairing (`/devices/pair-request` + polling `/devices/pair-status`), token in
      `expo-secure-store`. The API client now sends `X-Device-Token`.
- [x] `SyncProvider`: connects while paired, "downloading" until priority 1 synced,
      unpairs on `units.device_synced = 0`.
- [x] `units.org_id` added to `v2_device` (only tenant column kept: file paths are built
      offline).
- [x] §6 upload queue, simplified (`src/shared/uploads/`): `prepareUpload` (copy into
      `Paths.document/uploads`, path `org/type/yyyy/uuid.ext`) + `insertUpload(tx)` in the
      business transaction + `kickUploads()`. One worker, binary upload to
      `/powersync/upload-file`, 60 s stall watchdog, backoff 5 s → 10 min with jitter,
      permanent 4xx → `failed`. Row and local file deleted right after upload (screens
      use the S3 URL).
- [x] §4 cash (partial): `cash.repository` reads the local `unit_cash`/`units`;
      `cash.service` opens/closes through `/cash/mobile/*`; the paired layout guards on
      the row. Opening and closing block on a progress bar until sync confirms; close is
      refused while the PowerSync upload queue isn't empty. Pairing gate: `hasSynced`.
- [ ] Not verified on a device yet (pairing, first sync, upload, rejection, file queue).
- [ ] **Installment calculator** in TS (`src/features/sales/...`), a port of the Go
      rule (see "Installment rule"), with the Go test cases as fixtures. It feeds the
      semaphore, "due today" and the sale detail. It's computed in JS over the active
      portfolio, since there's no `expected_date` index to query.
- [ ] **Always send `payment_start_date`** on sale create/edit, computed in the unit's
      timezone, so the server never uses the `created_at` fallback.
- [ ] Sync visibility hooks (sync-plan.md §3, plus pending/failed uploads), §4 cash
      flow, unlock against `devices.password`, §5 reference sales
      repository. The sales repository creates a sale without installments; a term edit
      is a sales PATCH plus the movement PATCH.

### Open questions and found along the way (not done, by decision)
- [ ] The server semaphore (`semaphore.go`, "today") still uses Bogota for every unit.
      The user said "not now".
- [ ] `SyncFinishedSales` (`app/sale/app/semaphore.go`) has **no callers**: device
      payoffs and reopens never refresh `stored_semaphore_days` or restore sync. The
      user chose not to wire it into v2 for now.
- [ ] v1 bug: editing a sale regenerates its installments with the new
      `payment_day`/`payment_start_date` but never saves them on the sale row
      (`komerza-mobile/src/lib/queries/sales.ts` `updateSale`).
- [ ] From sync-plan.md: plaintext PowerSync API token in `config.yml`, private key in
      `.env.example`, `GET /sales/list-payments` without an org filter, JWT with
      personal data in `appv2/app.json`.

---

## Verification recipes

- **Unit:** `cd komerza-api && task test`. **Integration:** `task test:integration`
  (docker test DB on :5433). `TestPresaleLeaderReview` is flaky: it waits on WhatsApp
  sends.
- **Powersync DB tests** (`testdb.RequireTestDB`, skipped without `TEST_DB_HOST`):

  ```bash
  docker run -d --rm --name komerza-api-it-pg -e POSTGRES_USER=postgres -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=komerza_it_test -p 127.0.0.1:55491:5432 postgres:15 -c fsync=off
  GOOSE_DBSTRING="host=127.0.0.1 port=55491 user=postgres password=postgres dbname=komerza_it_test sslmode=disable" goose -dir ./db/migrations postgres up
  TEST_DB_HOST=127.0.0.1 TEST_DB_PORT=55491 TEST_DB_NAME=komerza_it_test go test -p 1 -count=1 ./app/powersync/app/
  docker rm -f komerza-api-it-pg
  ```

- **Validate the sync config locally:**
  - Run `journeyapps/powersync-service:1.25.0` against the dev DB (it has `wal_level=logical`
    and the `powersync` publication), with a scratch copy of `config.yml`: `sslmode:
    disable`, `client_auth.allow_local_jwks: true`, and the v2 streams pasted in.
  - Use a temporary role with `LOGIN REPLICATION` and `SELECT`, and a separate storage DB.
  - Call `POST /api/sync-rules/v1/validate` with `sync-config.yaml` and expect
    `valid: true`.
  - **Afterwards drop the replication slot** (`powersync_1_*`), the storage DB and the
    role, or WAL keeps growing on the dev DB.
- **Prod checks:** read-only only. One connection with
  `default_transaction_read_only=on` inside a `READ ONLY` transaction, `SELECT`s only.
  `.env` must point back to localhost afterwards.
