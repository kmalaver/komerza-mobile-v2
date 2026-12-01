# Offline sync (PowerSync + attachments)

## 1. Purpose
Keep a local SQLite replica of the unit's data, synced from the server via PowerSync, so every screen reads/writes locally and works offline; upload local writes as CRUD batches; upload/download file attachments (photos) through a separate queue with compression and retry.

## 2. Legacy files
- src/lib/powersync/schema.ts
- src/lib/powersync/connector.ts
- src/lib/powersync/system.ts
- src/lib/powersync/attachmentQueue.ts
- src/lib/powersync/storage.ts
- src/contexts/PowersyncContext.tsx
- src/app/(main)/_layout.tsx:31-84 (provider mount; device-unsynced watcher)
- src/app/_layout.tsx:22 (unused import of the provider)
- src/contexts/PairingContext.tsx:98-122 (disconnect on pair / unpair)
- src/services/file.ts
- src/services/instance.ts (axios: 15 s timeout, X-Device-Token)
- src/lib/queries/files.ts
- src/lib/queries/sales.ts:630-655, 750-775, 1060-1080 (inline attachment saving after sale/presale/payment)
- src/lib/queries/cash.ts:115-145, 185-210, 252-253 (inline attachment saving for movements)
- src/utils/files.ts (processFileUri, generateStandardFilePath, transformAttachmentToFileData)
- src/utils/mediaTypes.ts
- src/types/files.d.ts, src/types/auth.d.ts:17-24
- src/components/AttachmentManager/index.tsx, styled.ts
- src/components/ImageUploader/index.tsx, styled.ts
- src/components/LoadingScreen/index.tsx
- src/hooks/useRefreshOnFocus.ts
- src/app/(main)/(more)/close_cash.tsx:108-140, 171-205 (only place that inspects the upload queue)
- src/contexts/CashContext.tsx (watch query consumer)
- node_modules/@powersync/attachments (library behavior relied on: 30 s sync interval, cache limit 100)

## 3. Screens
There is no dedicated sync-status screen or indicator.

**Sync loading screen** (shown by the PowerSync provider instead of the whole main stack)
- Spinner; after 1 s shows title "Downloading data", subtitle "Syncing unit information", and a progress bar that advances randomly to ~80 % (not tied to real progress).
- Shown until local DB init + connect + attachment queue init complete, and — on the first launch of the day per auth token — until the first full sync completes.
- No error state, no retry, no timeout, no offline message.

**Attachment manager** (embedded component on sale / payment / movement / customer screens)
- Grid of thumbnails: persisted files first, then newly picked local images (only when editable).
- Tap thumbnail → full-screen pager viewer (horizontal, starts at tapped index), close button.
- Remove (x) on thumbnails when editable: new images always removable; persisted files only if a delete handler exists and `canDeleteFile` allows.
- Empty state: `emptyText` when there are no items and not editable.

**Image uploader** (embedded; buttons "Attach photo" (gallery) and "Take photo" (camera))
- While compressing, the pressed button shows "Processing…" + spinner and both buttons are disabled.
- Optional own thumbnail grid with remove buttons (hidden when used inside Attachment manager).
- Permission denied → alert with title and explanation. Processing error → alert.

**Close cash upload wait** (in close cash screen; owned by cash feature, documented here for sync behavior)
- If CRUD queue not empty: checks network; offline → error toast; else modal polls queue every 500 ms for up to 20 s showing elapsed seconds; timeout → "sync pending" error toast.

## 4. Flows

**F1 — Connect after pairing / app start**
1. Main layout requires paired; PowerSync provider mounts.
2. Init local DB (`powersync.db`, op-sqlite, 10 s lock timeout) → connect with connector → init attachment queue.
3. If `lastConnected` != `<auth_token>-<today date string>`: wait for first sync to finish (abortable only by unmount), then store it.
4. Provider renders the app.
5. Init errors (not aborted) are logged only; loading screen remains indefinitely.

**F2 — Credentials**
1. PowerSync asks for credentials → read `@auth_token`; none → no credentials (no sync).
2. `POST {API}/powersync/token` `{ token, app_version, locale }` (Accept-Language header).
3. OK → `{ power_sync_url, power_sync_token }` used as endpoint/token; token cached for uploads.
4. Error body `code: "invalid_token"` → remove `@auth_token` & `@data_unit`, call reset-pairing → app returns to pairing.
5. Any other failure → throws (PowerSync retries).

**F3 — Upload local writes**
1. PowerSync calls upload when CRUD queue non-empty and connected.
2. Take next CRUD transaction; build batch `[{ op, table, id, data: opData }]`.
3. `POST {API}/powersync/upload-data` with header `X-PowerSync-Token` and body `{ batch }`.
4. Non-2xx → throw (transaction stays queued; PowerSync retries it, blocking later ones).
5. 2xx with body `error` → logged only; transaction completed (removed from queue) anyway.
6. 2xx → transaction completed.

**F4 — Attach a photo to an entity**
1. User picks from gallery (permission → multi-select up to 5, picker quality 0.7) or camera (permission → capture, quality 0.7).
2. Each asset is processed sequentially: resized so the longest side is <= 1024 px (aspect kept; skipped if dimensions unknown) and re-encoded as WEBP at quality 0.5; result URI added to the screen's new-images list (deduped; truncated to `max` if given).
3. On save of the entity, each URI → file metadata (must exist; filename from URI or `image_<ts>.jpg`; media type from extension).
4. After the entity's DB transaction: for each file, path = `<org_id>/<type>/<year>/<filename>`; file copied natively into the attachments directory (overwrite if exists); attachment record queued for upload with size and media type; a `<entity>_files` row inserted (uuidv7 id, fk, file_path, metadata JSON `{ size, uploaded_by, content_type, original_name }`, created_at, sync_unit_id).
5. The `<entity>_files` row syncs via CRUD upload; the binary goes through the attachment queue.

**F5 — Attachment upload**
1. Queue watches queued uploads and also triggers every 30 s; uploads serially, oldest first.
2. If local file missing → record re-marked for download, skipped.
3. Stream file from disk: `POST {API}/powersync/upload-file`, binary body, headers Content-Type, Content-Disposition filename, X-File-Name = file path, X-Device-Token.
4. Watchdog cancels when no bytes progress for 60 s (checked every 5 s; counts from start).
5. Success (2xx) → record synced. Failure → retry on next trigger while the record is < 24 h old; older → archived (never uploaded).
6. Synced/archived records beyond the 100 most recent are deleted along with their local file.

**F6 — Viewing persisted files**
1. File rows joined to attachment records; if a local copy exists, the local URI is used; otherwise `{EXPO_PUBLIC_S3_URL}/{file_path}`.

**F7 — Deleting persisted files**
1. Only when a cash is open and the file row was created at/after that cash opened; others silently skipped.
2. Delete `<entity>_files` row (synced) and local attachment record/file; server owns S3 cleanup.

**F8 — Unpair / re-pair / device unsynced**
1. Pair (new token) and reset-pairing both disconnect and clear the local DB.
2. Main layout watches `units`; if `device_synced` flips from 1 to 0 → reset pairing (back to pairing screen).

## 5. Spec items

### Connection lifecycle
- SYNC-01: Sync starts only when the device is paired; while not paired the DB is disconnected and cleared. `src/contexts/PowersyncContext.tsx:14-38`
- SYNC-02: The app body (main stack) is not rendered until sync initialization resolves; the loading screen is shown instead. `src/contexts/PowersyncContext.tsx:42-49`
- SYNC-03: Initialization order: DB init → connect → attachment queue init. `src/lib/powersync/system.ts:62-65`
- SYNC-04: First full sync is awaited only once per (auth token, calendar day); key `lastConnected` = `<token>-<Date.toDateString()>`. `src/lib/powersync/system.ts:67-75`
- SYNC-05: Unmounting the provider aborts the first-sync wait without logging an error. `src/contexts/PowersyncContext.tsx:23-32`
- SYNC-06: An initialization error leaves the loading screen up with no retry (only logged). `src/contexts/PowersyncContext.tsx:22-28`
- SYNC-07: Local DB file `powersync.db`, SQLite lock timeout 10 000 ms. `src/lib/powersync/system.ts:19-24`
- SYNC-08: Loading screen details appear after 1000 ms; progress advances by random steps every 500 ms, capped at 80 %. `src/components/LoadingScreen/index.tsx:6,25-52`
- SYNC-09: Debug logging is enabled only in development. `src/lib/powersync/system.ts:13-17`

### Credentials
- SYNC-10: With no `@auth_token`, credentials are null (no connection attempted). `src/lib/powersync/connector.ts:20-23`
- SYNC-11: Token request: `POST /powersync/token` JSON `{ token, app_version, locale }`, header Accept-Language = app language. `src/lib/powersync/connector.ts:24-32`
- SYNC-12: Successful token response maps `power_sync_url` → endpoint and `power_sync_token` → token, cached for uploads. `src/lib/powersync/connector.ts:51-57`
- SYNC-13: Error body with `code = "invalid_token"` removes `@auth_token` and `@data_unit` and triggers reset-pairing. `src/lib/powersync/connector.ts:34-42`; `PowersyncContext.tsx:16-18`
- SYNC-14: Any other non-2xx token response throws (connection retried by PowerSync). `src/lib/powersync/connector.ts:47-48`

### CRUD upload
- SYNC-15: Upload throws if no PowerSync token has been obtained yet. `src/lib/powersync/connector.ts:61-63`
- SYNC-16: One CRUD transaction is uploaded per call; empty queue → no request. `src/lib/powersync/connector.ts:65-66`
- SYNC-17: Batch item = `{ op, table, id, data: opData }` for every operation of the transaction, in order. `src/lib/powersync/connector.ts:72-81`
- SYNC-18: Upload request: `POST /powersync/upload-data`, headers `Content-Type: application/json`, `X-PowerSync-Token`, body `{ batch }`. `src/lib/powersync/connector.ts:83-92`
- SYNC-19: Non-2xx upload response throws; the transaction stays at the head of the queue and is retried. `src/lib/powersync/connector.ts:93-95`
- SYNC-20: 2xx response with an `error` field (server rejection) is only logged; the transaction is completed and the local write is never retried nor surfaced to the user. `src/lib/powersync/connector.ts:97-107`
- SYNC-21: Unparsable 2xx response body still completes the transaction. `src/lib/powersync/connector.ts:103-107`
- SYNC-22: Writes made inside one local DB transaction (e.g. operation + geo_events) are uploaded as one batch. `src/lib/powersync/connector.ts:65-81`; `src/lib/queries/geoEvents.ts:1-3`

### Schema rules
- SYNC-23: `attachments` is a local-only table (never synced). `src/lib/powersync/schema.ts:606`
- SYNC-24: `geo_events` is insert-only (uploaded, not stored/downloaded). `src/lib/powersync/schema.ts:607`
- SYNC-25: `customers` has a unique index on (org_id, document_number). `src/lib/powersync/schema.ts:98-103`
- SYNC-26: All synced tables use text UUID primary keys except `cash_snapshots` (integer id). `src/lib/powersync/schema.ts:192-200`

### Device state watcher
- SYNC-27: When the first `units` row has `device_synced` change from 1 to 0, pairing is reset; the first observation never resets. `src/app/(main)/_layout.tsx:59-77`
- SYNC-28: Every `units` change updates the money country from `country_id`. `src/app/(main)/_layout.tsx:66`
- SYNC-29: Pairing with a new token disconnects and clears the local DB before storing the token. `src/contexts/PairingContext.tsx:98-109`
- SYNC-30: Reset-pairing clears token/unit data and disconnects + clears the local DB (including unsent CRUD). `src/contexts/PairingContext.tsx:111-122`; `system.ts:82-84`

### Image capture & compression
- SYNC-31: Gallery requires media-library permission; denial shows an alert and aborts. `src/components/ImageUploader/index.tsx:85-89`
- SYNC-32: Camera requires camera permission; denial shows an alert and aborts. `src/components/ImageUploader/index.tsx:120-124`
- SYNC-33: Gallery allows multi-select up to 5 images per pick; picker quality 0.7. `src/components/ImageUploader/index.tsx:91-96`
- SYNC-34: Landscape image wider than 1024 px is resized to width 1024; portrait/square taller than 1024 px is resized so height = 1024 (width proportional, rounded). `src/components/ImageUploader/index.tsx:28,41-47`
- SYNC-35: Images within 1024 px, or with unknown dimensions, are not resized but are still re-encoded. `src/components/ImageUploader/index.tsx:41,51-54`
- SYNC-36: Every image is saved as WEBP with compression 0.5. `src/components/ImageUploader/index.tsx:29,56-60`
- SYNC-37: Assets are processed sequentially; any failure aborts the whole pick with an error alert (none added). `src/components/ImageUploader/index.tsx:99-117,133-151`
- SYNC-38: New images are de-duplicated by URI and truncated to `max` when provided. `src/components/ImageUploader/index.tsx:74-80`
- SYNC-39: While processing, both buttons are disabled and the active one shows "Processing…". `src/components/ImageUploader/index.tsx:71,166-183`

### File preparation & linking
- SYNC-40: A picked file that no longer exists on disk fails with "file not found". `src/utils/files.ts:11-15`
- SYNC-41: Filename = last URI segment; if missing or without a dot → `image_<epoch ms>.jpg`. `src/utils/files.ts:18-21`
- SYNC-42: Media type from extension: webp, jpg/jpeg, png, heic, gif, pdf; otherwise `application/octet-stream`. `src/utils/mediaTypes.ts:3-16`
- SYNC-43: Remote file path = `<org_id>/<type>/<current year>/<filename>`; type ∈ sales, movements, … (per caller). `src/utils/files.ts:35-37`; `queries/files.ts:31`
- SYNC-44: Saving an attachment copies (does not move) the source into the attachments directory, overwriting an existing target, and records its size. `src/lib/powersync/attachmentQueue.ts:35-63`; `storage.ts:70-83`
- SYNC-45: Attachment record id = filename = remote file path; state queued-upload; timestamp = now. `src/lib/powersync/attachmentQueue.ts:22-33`; `queries/files.ts:33-37`
- SYNC-46: For each file, an `<entity>_files` row is inserted with metadata JSON `{ size, uploaded_by: advisor_id from @data_unit, content_type, original_name }` and `sync_unit_id` = unit id. `src/lib/queries/files.ts:39-51`
- SYNC-47: Attachments are saved after (outside) the entity's DB transaction. `src/lib/queries/files.ts:15`; `sales.ts:630-655`; `cash.ts:119-141`
- SYNC-48: Empty file list → no-op. `src/lib/queries/files.ts:23`

### Attachment upload
- SYNC-49: The queue retries pending uploads at least every 30 s (library default) plus on queue changes; uploads are serial, oldest first. `src/lib/powersync/system.ts:36-57`; `services/file.ts:46-47`
- SYNC-50: Upload streams the file from disk (never loaded in memory) to `POST /powersync/upload-file` with binary body and headers Content-Type (default `application/octet-stream`), Content-Disposition `attachment; filename="<path>"`, X-File-Name, X-Device-Token. `src/services/file.ts:11-37`; `storage.ts:14-28,62-71`
- SYNC-51: Upload is cancelled after 60 s without any byte progress (checked every 5 s; timer starts before the handshake). `src/services/file.ts:7-8,22-56`
- SYNC-52: A cancelled (stalled) upload fails with "network link died/stalled". `src/services/file.ts:62-74`
- SYNC-53: Non-2xx upload status fails the attempt. `src/services/file.ts:66-68`
- SYNC-54: Failed upload is retried while the record timestamp is less than 24 h old; otherwise the record is archived and never uploaded. `src/lib/powersync/system.ts:39-46`
- SYNC-55: Upload of a record whose local file is missing is skipped and the record marked for download. `node_modules/@powersync/attachments/lib/AbstractAttachmentQueue.js:170-177`
- SYNC-56: Download of a remote file: `GET {S3_URL}/{path}`; non-2xx is not retried; other errors retried while < 24 h old. `src/lib/powersync/storage.ts:34-48`; `system.ts:47-55`
- SYNC-57: Attachment ids are never watched (no automatic download of server files). `src/lib/powersync/attachmentQueue.ts:13-19`
- SYNC-58: Remote delete is a no-op on device (server cleans S3). `src/lib/powersync/storage.ts:50-55`; `queries/files.ts:104-106`
- SYNC-59: Only the 100 most recent synced/archived attachments keep local copies; older ones are deleted locally. `node_modules/@powersync/attachments/lib/AbstractAttachmentQueue.js:388-403`

### Display & delete
- SYNC-60: Persisted file URI = local attachment path when a local record exists, else `{EXPO_PUBLIC_S3_URL}/{file_path}`. `src/utils/files.ts:50-56`
- SYNC-61: Displayed filename = attachment filename → last path segment → "unknown". `src/utils/files.ts:58`
- SYNC-62: File deletion requires an open cash; with none, nothing is deleted. `src/lib/queries/files.ts:109-113`
- SYNC-63: Files created before the open cash's `opened_at` (or without created_at) are silently skipped on delete. `src/lib/queries/files.ts:122-123`
- SYNC-64: Deleting a file removes the `<entity>_files` row and the local attachment record/file. `src/lib/queries/files.ts:125-132`
- SYNC-65: Attachment manager lists persisted files first, then new images (new images only when editable). `src/components/AttachmentManager/index.tsx:44-47`
- SYNC-66: Remove button on a persisted file shows only if a delete handler exists and `canDeleteFile` (default true) allows; on a new image only if the list is editable. `src/components/AttachmentManager/index.tsx:51-54,76`
- SYNC-67: Empty text shows only when there are no items and the manager is not editable. `src/components/AttachmentManager/index.tsx:49,89`
- SYNC-68: Viewer opens at the tapped thumbnail's index, paging horizontally across all items. `src/components/AttachmentManager/index.tsx:73,110-120`

### Refresh helpers
- SYNC-69: Refresh-on-focus skips the first focus and calls refresh on every later focus. `src/hooks/useRefreshOnFocus.ts:4-16`
- SYNC-70: React Query refetches on window focus; app foreground maps to focus. `src/app/_layout.tsx:28-42,88-91`

### Pending-upload check (cash close)
- SYNC-71: "Pending transactions" = CRUD queue has a next transaction; check errors count as no pending. `src/app/(main)/(more)/close_cash.tsx:108-116`
- SYNC-72: With pending CRUD and no internet → error toast and abort; otherwise poll every 500 ms up to 20 s; timeout → "sync pending" toast. Attachment uploads are not checked. `src/app/(main)/(more)/close_cash.tsx:118-140,171-205`

## 6. Data
Local tables (PowerSync, all columns):
- `attachments` (local-only): id, filename*, local_uri, size, media_type, timestamp, state*.
- `units`: id*, org_id*, city_id, country_id, unit_number, name, is_active, created_at, updated_at, sales_limit, daily_spending_amount_limit, daily_spending_quantity_limit, payment_frequencies_config (JSON), custom_payment_frequencies, work_days (JSON), allow_sale_renewal, auto_open_cash, advance_days, on_time_days, near_late_days, late_days, device_synced, timezone, can_edit_customer.
- `devices`: id*, password*.
- `sales_advisors`: id*, first_name, second_name, first_last_name, second_last_name, document_number, document_type_id, phone_number, email, created_at, updated_at.
- `document_types`: id*, country_id, name, code (idx country_id).
- `customers`: address, birth_date, city_id, comments, consecutive, created_at, deleted_at, document_number, document_type_id, email, first_name, id*, is_active, last_name, neighborhood, org_id, phone_number, unit_id, updated_at, alias, identity_locked_fields (CSV) — unique (org_id, document_number).
- `customer_files`: id*, customer_id, file_path, metadata, created_at, sync_unit_id.
- `customer_references`: id*, customer_id, city_id, name, email, phone_number, comments, address, created_at, updated_at, sync_unit_id.
- `movement_types`: id*, org_id, name, category, is_active, country_id, created_at, updated_at, deleted_at.
- `unit_cash`: id*, org_id*, unit_id*, opened_at*, closed_at, initial_amount*, final_amount*, business_date*.
- `cash_snapshots`: id* (integer), cash_id*, sync_unit_id, expected_sales_to_collect (JSON), expected_collection_amount.
- `unit_cash_movements`: id*, org_id*, unit_id*, cash_id*, advisor_id, user_id, type, category, movement_type_id, description, amount*, latitude, longitude, created_at.
- `unit_cash_movement_files`: id*, movement_id, file_path, metadata, created_at, sync_unit_id.
- `presales`: id*, org_id, unit_id, customer_id, is_renewal, amount, payment_frequency, installments_count, interest_rate, total_amount, seller_id, comments, payment_start_date, payment_day, status, reject_reason, reviewed_by, reviewed_at, created_at, updated_at.
- `sales`: id*, consecutive, org_id, unit_id, customer_id, presale_id, is_renewal, amount*, payment_frequency, installments_count, interest_rate, total_amount*, seller_id, comments, is_active, paid_amount*, initial_paid_amount*, payment_start_date, payment_day, created_at, updated_at, finished_at, status, cash_id, movement_id, route_order, stored_semaphore_days.
- `sale_files`: id*, sale_id, file_path, metadata, created_at, sync_unit_id.
- `presale_files`: id*, presale_id, file_path, metadata, created_at, sync_unit_id.
- `sale_installments`: id*, sale_id*, unit_id*, sync_unit_id, index*, expected_date*, created_at.
- `sale_payments`: id*, sale_id*, movement_id, amount*, payment_date, payment_method, sync_unit_id, cash_id.
- `unpayment_reasons`: id*, org_id, name, is_active, created_at, updated_at, deleted_at.
- `sale_unpayments`: id*, sale_id, reason_id, comments, cash_id, latitude, longitude, created_at, sync_unit_id.
- `pre_movements`: id*, org_id*, unit_id*, cash_id*, advisor_id, type, movement_type_id, description, amount*, latitude, longitude, status, reject_reason, reviewed_by, reviewed_at, created_at, updated_at.
- `pre_movement_files`: id*, pre_movement_id, file_path, metadata, created_at, sync_unit_id.
- `payment_approvals`: id*, org_id*, unit_id*, cash_id*, status* (pending|approved|rejected), code*, sale_id*, count, amount, reviewed_by, reviewed_at, reject_reason, is_used, created_at, updated_at.
- `geo_events` (insert-only): see geolocation.md.
(* = not null)

API endpoints:
- `POST /powersync/token` `{ token, app_version, locale }` → `{ power_sync_url, power_sync_token }`; error `{ code: "invalid_token" }`.
- `POST /powersync/upload-data` header `X-PowerSync-Token`, body `{ batch: [{ op: PUT|PATCH|DELETE, table, id, data }] }` → `{ error?: string }`.
- `POST /powersync/upload-file` binary body; headers Content-Type, Content-Disposition, X-File-Name (= storage path), X-Device-Token.
- `GET {EXPO_PUBLIC_S3_URL}/{file_path}` (unauthenticated read of attachments).

Query keys: none owned (consumers use their own; refresh-on-focus helper).
AsyncStorage: `@auth_token`, `@data_unit` (`advisor_id` read), `lastConnected`.

## 7. Offline / connectivity behavior
- All reads/writes are local; CRUD queue persists across restarts and uploads when connected.
- First launch of each day blocks on the loading screen until a full sync completes; offline this never completes (no timeout/escape).
- Server rejection of a batch is discarded silently; HTTP failure blocks the queue until it succeeds.
- Attachments: retried every 30 s while < 24 h old, then abandoned.
- No online/offline indicator, pending count, last-synced time, or sync error UI anywhere.

## 8. Native / Expo touchpoints
- @powersync/react-native + @powersync/op-sqlite (SQLite), @powersync/drizzle-driver, @powersync/attachments.
- expo-file-system (copy, info, createUploadTask BINARY_CONTENT, documentDirectory).
- expo-image-picker (camera, library), expo-image-manipulator (resize, WEBP).
- expo-network (used by cash close to check connectivity).

## 9. Open questions
- What should happen when the server rejects a batch (`error` in 2xx)? Surface to user, keep a dead-letter list, or retry?
- Should a 4xx on upload-data be treated as permanent to avoid blocking the queue forever?
- Should the daily first-sync wait have a timeout / offline bypass?
- Should unsent CRUD and attachments be protected (or warned about) before unpair / device_synced=0 clears the DB?
- Is the 24 h attachment retry cutoff acceptable for multi-day offline rural use?
- Should attachments be served through signed URLs instead of a public S3 base URL?
- Filename collisions in `<org>/<type>/<year>/<filename>` — should a UUID be part of the path?
- What sync status UI is required in v2 (pending count, last sync, offline badge)?
- Should `devices.password` be synced to the client?
