# PowerSync for komerza-mobile-v2 — streams, client setup, cash flow

## Context

`komerza-mobile-v2` is the rewrite of `komerza-mobile`, built to use less CPU, RAM and network. It has the routing, guards (`/sync` → `/unlock` → `/cash-closed` → `(app)`), React Query data layer and `invalidateTables`, but no local DB: `sync-provider.tsx`, `cash-store.ts`, `tables.ts` and the sales repository are placeholders.

What the old app and server do today, and why it doesn't scale:
- **Everything is `auto_subscribe`** in `komerza-api/.server/powersync/config/sync-config.yaml`. Every device holds **all** `sales`, `presales`, `customers` and `unit_cash` rows its unit ever had, with `SELECT *`. Only sale children are evicted (`db/scripts/nullify_sync_unit_id.sql`), and nothing schedules that script. `customer_references` is never evicted.
- **Upload endpoint** (`app/powersync/app/upload.go`): a generic table writer. It doesn't check the tenant (the org check is commented out). Any data error returns HTTP 200 `{error}`, and the client completes the transaction, so **rejected writes vanish silently**. An unknown op commits half a batch. It overwrites client timestamps that are more than 1 h off, which breaks offline writes uploaded late.
- **No sync visibility** of any kind: queue, rejections, disk usage.
- **Cash flow** is mixed into a "login" page. The cash state comes from an online API with an offline fallback.

Decisions taken (with the user):
1. **Device holds the active portfolio only.** Sales and customers get a server-maintained `sync_unit_id`, like their children already have. Presales, expense requests and payment approvals sync for the current cash only. History (finished sales, customer history, past cashes, past presales) is online-only.
2. **Customers without an active loan:** a slim offline directory (id, name, document, phone).
3. **Portfolio syncs whenever paired, keyed by unit**, so it persists and only deltas download. Only cash-scoped data (snapshot, movements, expense requests, approvals) depends on an open cash. Keying a bucket by `cash_id` would mean a full re-download every day.
4. **Scope:** v2 client PowerSync setup, new v2-only streams, and a v2 upload endpoint with structured rejections and a local rejection log. Sync-visibility data hooks with no UI. The upload queue is designed here and built next step.

## 1. Server: v2 sync streams (komerza-api)

Both apps share one PowerSync service (prod `journeyapps/powersync-service:1.25.0`), so the v2 streams sit **next to** the legacy ones:
- **v2 streams are `auto_subscribe: false`.** The old app never subscribes to them.
- **v2 connects with `includeDefaultStreams: false`**, so it never downloads the legacy streams.
- Legacy streams are deleted once the old app is retired.

Every query uses **explicit column lists**. Tenant columns (`org_id`, `unit_id`, `sync_unit_id`) are left out: the upload endpoint fills them from the JWT (section 2). Exact columns are settled per table while writing the Drizzle schema, starting from what the old app reads.

```yaml
with:
  active_cash: SELECT id FROM unit_cash WHERE unit_id = auth.parameter('unit_id') AND closed_at IS NULL

streams:
  v2_device:            # priority 1: unlock + cash-closed screen need only this
    priority: 1
    queries:
      - SELECT id, name, unit_number, country_id, city_id, timezone, auto_open_cash, sales_limit, ... FROM units WHERE id = auth.parameter('unit_id')
      - SELECT id, password FROM devices WHERE unit_id = auth.parameter('unit_id')  # 1 device per unit
      - SELECT id, first_name, ... FROM sales_advisors WHERE unit_id = auth.parameter('unit_id')
      - SELECT id, cash_number, business_date, opened_at, initial_amount FROM unit_cash
          WHERE unit_id = auth.parameter('unit_id') AND closed_at IS NULL           # open cash only; no history
  v2_catalogs:
    priority: 1
    queries:
      - SELECT id, name, code FROM document_types WHERE country_id IN (SELECT country_id FROM units WHERE id = auth.parameter('unit_id'))
      - SELECT id, name, category FROM movement_types WHERE org_id = auth.parameter('org_id') AND deleted_at IS NULL
      - SELECT id, name FROM unpayment_reasons WHERE org_id = auth.parameter('org_id') AND deleted_at IS NULL
  v2_portfolio:         # keyed by unit: persists across cashes, deltas only
    priority: 2
    queries:
      - SELECT ... FROM sales     WHERE sync_unit_id = auth.parameter('unit_id')
      - SELECT ... FROM customers WHERE sync_unit_id = auth.parameter('unit_id')
      - SELECT id, first_name, last_name, alias, document_number, phone_number, is_active
          FROM customers AS customers_index WHERE unit_id = auth.parameter('unit_id') AND deleted_at IS NULL
      - sale_installments, sale_payments, sale_unpayments, sale_files, customer_files,
        customer_references   WHERE sync_unit_id = auth.parameter('unit_id')
  v2_cash:              # current cash only: empty while no cash is open, leaves the device on close
    priority: 2
    queries:
      - cash_snapshots, unit_cash_movements, pre_movements, payment_approvals, presales
          WHERE cash_id IN active_cash
      - SELECT f.* FROM presale_files f INNER JOIN presales p ON p.id = f.presale_id WHERE p.cash_id IN active_cash
      - same join for pre_movement_files → pre_movements and unit_cash_movement_files → unit_cash_movements
```

- **Presales, expense requests (`pre_movements`) and payment approvals sync for the current cash only.** Closing a cash is already blocked while presales or expense requests are pending, so none carry over to the next cash.
- **Their files follow the parent's `cash_id` through an inner join**, so they leave with the cash and don't need `sync_unit_id` eviction. Joins are allowed in streams (inner, equality only, columns from one table). Validate them on the local service first.

- `customers_index` is a separate client table, made with a `FROM ... AS` rename. Two buckets carrying the same row id with different column sets would conflict. Check the rename syntax with the PowerSync CLI or a local docker service before deploying.
- `cash_snapshots` and the movement tables share priority 2 with the portfolio, because the docs say deletes only apply once every priority has finished.

**Schema and eviction (migration plus code):**
- Add nullable `sync_unit_id` and an index to `sales` and `customers`, with a backfill:
  - sales: active, or finished inside the open cash
  - customers: those with a synced sale, a presale in the open cash, or created in the last 7 days
- Add nullable `cash_id` (FK to `unit_cash`) and an index to `presales`. Backfill it from the cash open when each presale was created. The v2 upload fills it with the unit's open cash on PUT. The old app ignores the column.
- Tables are already in the `powersync` publication.
- **Set `sync_unit_id`:** the v2 upload fills it on PUT. Extend the places that already restore children (`activate-sale.go`, `create-payment.go`, `transfer-sales.go`) so they also restore the sale and its customer.
- **Clear `sync_unit_id`:** extend `nullify_sync_unit_id.sql` to sales, customers and `customer_references`, keeping the rule "finished > 7 days and not in the open cash".
- **Schedule it:** run it per unit in the cash-close background work (`app/cash/app/open-close.go`), plus a daily job as a safety net.
- The old app is unaffected: its streams still key on `unit_id`.

**Deploy:**
- Update `sync-config.yaml`, the copy embedded in `config.yml`, and the SSM param `/prod/powersync/config` (runbook `.server/powersync/readme.md`).
- On this storage version a deploy rebuilds all buckets, so **old-app clients re-download everything once**. Deploy off-hours, and preferably once, together with the eventual MongoDB storage migration if it's close.

## 2. Server: v2 upload endpoint and token fixes

`POST /powersync/v2/upload-data`, a new handler next to `upload.go` that reuses its middleware, normalizers, observers and action logs:
- **Input:** one PowerSync transaction, `{ ops: [{op, table, id, data}] }`.
- **Whitelist** of v2-writable tables and columns. Anything else is rejected, never ignored.
- **Tenant:** the server fills `org_id`, `unit_id`, `sync_unit_id` and `advisor_id` from the JWT. PATCH and DELETE are scoped with `WHERE id = ? AND <tenant column> = ?`.
- **Business guards** in the same DB transaction, starting with: writes carrying a `cash_id` that isn't the unit's open cash are rejected (`cash.closed`).
- **Timestamps:** keep the client's value. Clamp future values to now; don't overwrite anything older than 1 h.
- **Response:**
  - accepted: `200 {status:"ok"}`
  - rejected: `200 {status:"rejected", code, message, op_index, table, id}`. `message` is localized through `Accept-Language`, like `ApiError`.
  - temporary failure: 5xx. Unknown op means rejected (fixes the half-commit bug).
- **Token endpoint fixes** (`token.go`):
  - `invalid_token` → **401**: today it comes out as a 500, and the client must not unpair on server failures.
  - nil check on `device.UnitID`.
- **Tests:** `app/powersync/app/upload_v2_test.go` covers accept, whitelist, tenant mismatch, closed cash, unknown op and the timestamp clamp. Follow the style of `restricted_test.go` and `limits_test.go`.

## 3. Client: PowerSync core (komerza-mobile-v2)

**Packages** (`pnpm expo install`):
- `@powersync/react-native` (2.4.x)
- `@op-engineering/op-sqlite@^18`: the SDK's peer range is `>=17.1 <19`
- `@powersync/drizzle-driver`, `drizzle-orm`
- `uuidv7`
- `expo-secure-store`

Needs a dev build. The Rust sync client is the default in this SDK version. No `@powersync/react`: data goes through React Query as `AGENTS.md` requires.

**Files:**
- `src/shared/db/schema.ts`: Drizzle `sqliteTable`s for every v2 stream table, plus local-only `sync_rejections`, wrapped in `DrizzleAppSchema`. Indexes on the filter and join keys the screens use (`sale_id`, `customer_id`, `cash_id`, `status`, `expected_date`).
  - Use the default managed (JSON-view) tables for now. Scoping keeps per-device data small; move hot tables to raw tables only if profiling shows a need.
- `src/shared/db/database.ts`: a lazy singleton.
  - `new PowerSyncDatabase({ schema, database: new OPSqliteOpenFactory({ dbFilename: "komerza.db" }) })` and `db = wrapPowerSyncWithDrizzle(...)`.
  - Imported only by repositories and the sync feature.
- `src/shared/db/connector.ts`:
  - `fetchCredentials`: POST `/powersync/token` with `{token, app_version, locale}`. On 401 `invalid_token` → `usePairing.getState().unpair()`. On 403 `account_suspended`, surface it and keep the device paired.
  - `uploadData`: `getNextCrudTransaction()` → POST the v2 endpoint with `X-PowerSync-Token`.
    - `ok` → `complete()`.
    - `rejected` → insert into `sync_rejections` (tx id, ops JSON, code, message, at), then `complete()`.
    - Network error or 5xx → throw, so PowerSync retries.
  - Classifying the response is a pure function so it can be unit-tested.
- `src/shared/db/streams.ts`: the v2 stream names and `subscribeStreams(db)`.
  - Called after `connect(connector, { includeDefaultStreams: false, params: {} })`.
  - Each subscription uses a long `ttl` (7 days), so data survives restarts and app updates, and a stream removed from code still expires.
- `src/shared/db/change-listener.ts`: one `db.onChangeWithCallback(..., { throttleMs })` → `invalidateTables(changedTables)`.
  - Check during implementation whether `changedTables` reports view names or `ps_data__*`.
  - Remove the dummy repositories' manual `invalidateTables` calls.
- `src/shared/data/tables.ts`: `TableName = keyof typeof schema`.
- `src/features/sync/sync-provider.tsx`:
  - Connects once while paired; doesn't reconnect on focus or token refresh.
  - On unpair → `disconnectAndClear()`.
  - Watches `units.device_synced = 0` → unpair.
  - First pairing: shows a "downloading" state until `v2_device` has synced. Later launches don't wait, because `hasSynced` persists.
- `src/features/pairing/token-storage.ts` → `expo-secure-store`. Replace the dummy pairing service with the real calls the old app uses: `POST /devices/pair-request` and `/devices/pair-status`. The stored token is `deviceId.authToken`, which is what `/powersync/token` expects.

**Sync visibility, data only** (`src/features/sync/sync-status.queries.ts` + `sync-status.repository.ts`):
- `useSyncState()`: connected, connecting, downloading, uploading, `lastSyncedAt`, download and upload errors, per-stream `hasSynced` and progress. Fed by `db.registerListener({ statusChanged })` into a small zustand store.
- `usePendingChanges()`: `db.getUploadQueueStats(true)` (count and bytes), plus the oldest pending op's table and time from `ps_crud`.
- `useSyncRejections()` and `dismissRejection(id)`.
- `useStorageUsage()`: DB size from `PRAGMA page_count/page_size/freelist_count`. The uploads folder size is added with the upload queue.

## 4. Client: cash flow from synced data

Replace the zustand `cash-store.ts`:
- `src/features/cash/cash.repository.ts`: `getCurrent()` is the local `unit_cash` row (only the open one syncs).
- `cash.service.ts`: `open()` and `close()` call `POST /cash/mobile/open-cash` and `/close-cash`.
- `cash.queries.ts`: `useCurrentCash` (`meta.tables: ["unit_cash"]`), `useOpenCash`, `useCloseCash`.

| Situation | Behaviour |
|---|---|
| Paired, `v2_device` not synced yet | Loading state (first pairing only) |
| Unlocked, no open cash | `/cash-closed`. It shows "Open cash" when `units.auto_open_cash` is on and the device is online, otherwise "ask an admin". Portfolio and catalogs keep syncing in the background. |
| Open cash | Online, user waits. On API success, wait (local watch, about 15 s) for the row to arrive; the guard then moves to `(app)`. Never write the cash locally. |
| Close cash | Online only. First wait for `ps_crud` to drain (show progress; time out with a message). Server validations (pending presales or expense requests) come back as `ApiError`. After success, wait for the row to leave; the cash-scoped data leaves with it, and the guard moves to `/cash-closed`. |
| Admin reopens (web) | `closed_at` becomes NULL, the row syncs back and the guard moves into `(app)` automatically. |
| Admin closes while the device is offline | Local writes keep queuing. On reconnect the v2 endpoint rejects them (`cash.closed`), they're logged in `sync_rejections`, then the cash leaves. |

- `(paired)/_layout.tsx` reads `useCurrentCash()` instead of the store.
- `unlock-form.tsx` checks the PIN through a `device.repository.ts` against `devices.password`, the same comparison the old app does.

## 5. Reference repository

Replace `sales.repository.ts`'s dummy binding with a Drizzle implementation covering `list`, `getById` and `create`:
- one transaction
- UUIDv7 ids
- cash movement row created alongside, as the old app does

Keep `sales.repository.dummy.ts` for tests. Other features follow this pattern later.

## 6. Upload queue: design only, built next step

- **Local-only table `upload_queue`:** id, `remote_path` (`org/type/yyyy/uuid.ext`, as today), `local_path`, mime, size, `ref_table`, `ref_id`, state (`queued`, `uploading`, `done`, `failed`), attempts, `next_attempt_at`, `last_error`, `created_at`, `done_at`.
- **Enqueue** in the same Drizzle transaction as the business row and its `*_files` row. Images are compressed (`expo-image-manipulator`) into `Paths.document/uploads/`.
- **Worker:**
  - Runs one upload at a time.
  - Triggers: enqueue, back online, app active.
  - Exponential backoff with jitter. 4xx other than 408/429 → `failed` and shown to the user; everything else retries without limit.
  - Stall watchdog; streams from disk to the existing `POST /powersync/upload-file`, which must stay idempotent per path.
- **Cleanup:** delete the local file once it's uploaded and its row has left the device. Screens show the local file if present, otherwise the S3 URL through the `expo-image` cache. No attachment downloads, and no PowerSync attachments helper.
- **Visibility:** pending, failed, and bytes waiting feed into `sync-status`.

## Verification

- **Server:**
  - `go test ./app/powersync/...`
  - Validate the new sync config against a local `.server/powersync` docker service and check the logs for errors.
  - Use the Sync Diagnostics client for one real large unit, comparing legacy and v2 bucket and row counts and bytes.
- **Client:**
  - `pnpm expo lint`, `pnpm exec tsc --noEmit`, `pnpm test`.
  - New tests: upload-response classification, cash queries, and the sales repository contract against the dummy.
- **End to end** on an Android dev build against dev-api:
  1. Pair and see the first sync.
  2. Unlock with the synced PIN.
  3. Open the cash.
  4. Create a sale in airplane mode, reconnect, confirm it uploads.
  5. Force a rejection (write to a closed cash) and see it in `sync_rejections`.
   After closing, check that the presales, expense requests, approvals and their files are gone from the local DB.
  6. Close the cash; reopen it from the web and watch the app return.
  7. Compare `useStorageUsage` with the old app's DB size on the same unit.

## Found along the way (outside this step; tell the user)

- `komerza-api/.server/powersync/config/config.yml` has a plaintext PowerSync API token, and `.env.example` has a private key.
- `GET /sales/list-payments` doesn't filter by org.
- `appv2/app.json` contains a JWT holding personal and bank data.
- `nullify_sync_unit_id.sql` isn't scheduled anywhere.
