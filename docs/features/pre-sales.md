# Pre-sales (Solicitudes de crédito / "Enviar a estudio")

## 1. Purpose
A pre-sale is a credit application the advisor submits for back-office review instead of disbursing directly (because it fails direct-sale rules, the advisor chooses so, or identity verification only allows it). The app creates it locally, lists applications of the current cash, and shows their status; approval/rejection and conversion to a credit happen on the server.

## 2. Legacy files
- `src/app/(main)/(more)/pre_sales.tsx` — applications list (More → "Solicitudes de crédito")
- `src/app/(main)/(sales)/presale_details.tsx` — application details
- `src/app/(main)/(sales)/create_sale.tsx` — submission entry point ("Enviar a estudio")
- `src/screens/sales/CardPreSale/index.tsx`, `styled.ts` — list card
- `src/hooks/useSales.ts` — useListPresales, usePresaleById, useCreatePresale
- `src/lib/queries/sales.ts` — listAllPresales, getPreSaleById, createPresale, getPaymentLockReason, createSale (presale_id effects)
- `src/lib/queries/cash.ts` — getCurrentCashOffline; close-cash summary counts pending pre-sales (`:518,536`)
- `src/app/(main)/(more)/close_cash.tsx` — blocks closing while pre-sales are pending (`:151-160`)
- `src/constants/settings.tsx` — More menu entry (`:29-33`)
- `src/lib/notifications/pendingRoute.ts` — `presale_review` push routing
- `src/lib/powersync/schema.ts` — `presales`, `presale_files`; `src/lib/powersync/system.ts` (powerSyncDb watch)
- `src/lib/queries/geoEvents.ts`, `src/features/geolocation` — kind "presale"
- `src/features/identity-verification` — `allow_as_presale` fallback
- `src/utils/salesValidation.ts`, `src/utils/schema.ts`, `src/utils/files.ts`, `src/utils/functions.ts`
- `src/components/CardUser`, `AttachmentManager`, `Header`, `Spinner`, `TextField` (InputSearch), `Typography`, `Toast`
- `src/types/sales.d.ts` (IPresale), `src/locales/*/loans.json`, `common.json` (`applicationStatus`), `errors.json`

## 3. Screens

### 3.1 Applications list — `/(main)/(more)/pre_sales`
- Shows: app header, back row with title "Solicitudes de crédito", search box, cards of applications created since the open cash opened (whole unit, newest first).
- Actions: search (debounced 800 ms); tap card → details; back.
- Live: re-queries whenever the set of pending applications or the set of credits with a presale_id changes in the local DB (i.e., after sync of an approval/rejection).
- Loading: full-screen spinner (also on every new search term).
- Empty: blank (no message). Error (e.g. no open cash): blank (not shown).

### 3.2 Application card
- Customer name "(alias) first last", "ID <customer consecutive or document>", photo count badge (when > 0), status chip Pendiente/Aprobada/Rechazada, installment value, installments count, "Saldo" (= total amount), loan amount.

### 3.3 Application details — `/(main)/(sales)/presale_details?saleID=<presaleId>`
- Customer card (customer ID, created date, name, document, edit/share).
- "Detalles": installments count, pending installments "N/N", installment value, interest %, last payment date ("-"), photos (read-only).
- No status, rejection reason, loan amount or total is shown. No actions.
- Loading: spinner. Not found: no error UI.

## 4. Flows

### 4.1 Submit an application (from create credit)
1. `/(main)/(sales)/create_sale` `{ customerId }` → fill form → primary button → action modal.
2. Choose "Enviar a estudio" (offered always when the customer can get any credit; the only option when not eligible for direct sale). Also reached when "Registrar crédito" is chosen but identity verification returns `allow_as_presale`.
3. No-images modal if no images → continue.
4. Identity gate → must allow continuing.
5. Location acquired (kind "presale"); may stop if required and unavailable.
6. Application written locally → `replace` to `/(main)/(tabs)/sales` (not to the application).
7. Error → toast (message or "No se pudo enviar el crédito a estudio.").

### 4.2 Review applications
1. More tab → "Solicitudes de crédito" → push `/(main)/(more)/pre_sales`.
2. Tap card → push `/(main)/(sales)/presale_details` `{ saleID: presale.id }`.

### 4.3 Approval / conversion (server-driven)
1. Back office reviews; server sets `presales.status` to `approved` or `rejected` (+ `reject_reason`, `reviewed_by`, `reviewed_at`) and, on approval, creates a `sales` row with `presale_id` = application id.
2. PowerSync syncs both; the list re-queries via its watches and the card chip changes.
3. Push `presale_review`: approved with `sale_id` → `/(main)/(sales)/sale_details` `{ saleID: sale_id }`; otherwise → `/(main)/(sales)/presale_details` `{ saleID: presale_id }`.
4. The resulting credit cannot be edited from the app (edit button hidden when presale_id present).

## 5. Spec items
- PRE-01: The More menu entry "Solicitudes de crédito" opens the applications list. `src/constants/settings.tsx:29-33`
- PRE-02: The list requires an open cash; without one the query fails with "No hay caja abierta." `src/lib/queries/sales.ts:224-227`
- PRE-03: The list contains all applications with created_at ≥ open cash opened_at (not filtered by seller or status), ordered by created_at descending, with customer and files. `src/lib/queries/sales.ts:229-240`
- PRE-04: Search is applied 800 ms after the last keystroke. `src/app/(main)/(more)/pre_sales.tsx:40-43`
- PRE-05: Search (trimmed, lowercase, no accent folding) matches substring of customer consecutive, "first last", first name, last name, document number, or the application id; applications without customer never match; blank query = all. `src/lib/queries/sales.ts:243-263`
- PRE-06: The list re-queries whenever the local set of pending applications or of credits with a presale_id changes. `src/app/(main)/(more)/pre_sales.tsx:45-57`
- PRE-07: While loading (including after each new search term) the whole screen is replaced by a spinner. `src/app/(main)/(more)/pre_sales.tsx:37,59`
- PRE-08: Card status chip: "pending" (warning), "approved" (success), "rejected" (error), case-insensitive; null or unknown values show as pending. `src/screens/sales/CardPreSale/index.tsx:29-58`
- PRE-09: Card installment value = round(total_amount / (installments_count || 1), 2); installments shown = installments_count || 1. `src/screens/sales/CardPreSale/index.tsx:84-88`
- PRE-10: Card "Saldo" = total_amount; "Valor del crédito" = amount. `src/screens/sales/CardPreSale/index.tsx:86,89,132-141`
- PRE-11: Card customer ID = customer consecutive, else document number, else empty. `src/screens/sales/CardPreSale/index.tsx:91`
- PRE-12: Photo badge shows the number of linked files, hidden when 0. `src/screens/sales/CardPreSale/index.tsx:94-118`
- PRE-13: Tapping a card opens application details with saleID = application id. `src/screens/sales/CardPreSale/index.tsx:98`
- PRE-14: Details load fails with "La solicitud de crédito no existe." when the id is unknown. `src/lib/queries/sales.ts:417-428`
- PRE-15: Details: total = total_amount ?? amount ?? 0; installment value = round(total / installments, 2), "-" when installments 0; pending installments = installments_count (no payments). `src/lib/queries/sales.ts:430-446`, `src/app/(main)/(sales)/presale_details.tsx:85-94,137-150`
- PRE-16: Details interest shown raw with "%" (no rounding); last payment date always "-". `src/app/(main)/(sales)/presale_details.tsx:95-104,151-161`
- PRE-17: "Enviar a estudio" is available whenever the customer has no active credit (SALE-34), regardless of eligibility. `src/app/(main)/(sales)/create_sale.tsx:372,514-549`
- PRE-18: Identity status `allow_as_presale` routes any submission (even "Registrar") to the application path. `src/app/(main)/(sales)/create_sale.tsx:264-266`
- PRE-19: Application payload equals the credit payload: amount, payment_frequency, installments_count, interest_rate (NaN→0), total_amount = amount × (1 + interest/100), comments, customer_id, payment_start_date (unset), payment_day, files, optional geo. `src/app/(main)/(sales)/create_sale.tsx:211-233`
- PRE-20: Create fails with "El cliente es obligatorio para crear una solicitud de crédito." without customer, and "No hay caja abierta." without open cash. `src/lib/queries/sales.ts:668-674`
- PRE-21: Create fails with "El cliente ya tiene un crédito activo…" when the customer has an unfinished credit. `src/lib/queries/sales.ts:676-684`
- PRE-22: Create fails with "El cliente ya tiene un crédito registrado en esta caja…" when the customer has any credit in the open cash. `src/lib/queries/sales.ts:686-694`
- PRE-23: Create fails with "El cliente ya tiene una solicitud de crédito pendiente de revisión…" when the customer has any application with status "pending". `src/lib/queries/sales.ts:697-704`
- PRE-24: No amount/frequency/installments/interest rule validation is applied to applications beyond the form schema (amount > 0, frequency required, installments ≤ amount). `src/lib/queries/sales.ts:659-777`, `src/utils/schema.ts:76-91`
- PRE-25: is_renewal = 1 iff the customer already has any credit. `src/lib/queries/sales.ts:707-712`
- PRE-26: Application row: uuidv7 id, org/unit, customer, amount, frequency, installments (0 default), interest (0 default), seller_id = advisor id, total_amount = sent total or amount, comments ("" default), payment_start_date/payment_day or null, created_at/updated_at now, status "pending". No cash movement and no installments are created. `src/lib/queries/sales.ts:714-733`
- PRE-27: With a location, a geo event type "presale" is inserted with saleId null. `src/lib/queries/sales.ts:735-747`
- PRE-28: Attached images are saved under the "presales" path and linked through presale_files with metadata {size, uploaded_by, content_type, original_name}. `src/lib/queries/sales.ts:750-774`
- PRE-29: After create, "presales", "sales" and "sales_to_collect" queries are invalidated (a pending application locks the customer's last finished credit). `src/hooks/useSales.ts:54-67`
- PRE-30: On success: modal closed, images cleared, form reset, navigation replaces to the Sales tab. `src/app/(main)/(sales)/create_sale.tsx:233-237`
- PRE-31: On failure: toast with the message, or "No se pudo enviar el crédito a estudio." `src/app/(main)/(sales)/create_sale.tsx:238-241`
- PRE-32: While a customer has a pending application, payments and missed payments on their finished credit are blocked with lock reason "pending_application". `src/lib/queries/sales.ts:505-511`
- PRE-33: Cash close is blocked while the unit has any pending application (count of all pending applications, not cash-scoped). `src/lib/queries/cash.ts:518`, `src/app/(main)/(more)/close_cash.tsx:151-160`
- PRE-34: Push `presale_review` routes to the credit when `approved` and `sale_id` are present, else to the application when `presale_id` is present, else nowhere. `src/lib/notifications/pendingRoute.ts:20-26`
- PRE-35: A credit with presale_id hides "Editar crédito" in credit details. `src/app/(main)/(sales)/sale_details.tsx:175,440`

## 6. Data
- PowerSync tables read: `presales` (+ `customers`, `presale_files` → `attachments`), `sales` (validation, watch on presale_id), `unit_cash`, `units`.
- Written: `presales` (insert, status "pending"), `presale_files` (insert), `attachments` (queue), `geo_events` (insert-only). Server writes back status/reject_reason/reviewed_by/reviewed_at and creates `sales` with `presale_id`.
- Upload via PowerSync batch `POST /powersync/upload-data` `{ batch: [{ op, table: "presales", id, data }] }`.
- Raw watched SQL: `SELECT id FROM presales WHERE status = 'pending'`, `SELECT id, presale_id FROM sales WHERE presale_id IS NOT NULL`.
- Query keys: `["presales", searchQuery]` (list), `["presales", id]` (details); create invalidates `["presales"]`, `["sales"]`, `["sales_to_collect"]`.
- AsyncStorage: `@data_unit` (advisor_id).
- Enums: status `pending|approved|rejected`; geo kind `presale`; identity fallback `allow_as_presale`.
- Push data: `{ type: "presale_review", approved, sale_id, presale_id }`.

## 7. Offline / connectivity behavior
- Submission, list and details are local; applications created offline upload when connected.
- Approval can only happen server-side; status changes arrive through sync and are picked up live by the list.
- Offline, an application stays "pending" locally indefinitely; meanwhile it blocks cash close and payments on the customer's finished credit.
- Push routing to an approved credit can arrive before the credit has synced (details then has no data).

## 8. Native / Expo touchpoints
- PowerSync `watch` queries for live refresh.
- expo-image-picker via ImageUploader; attachment queue.
- Location + identity verification gates before submit.
- Push notification tap routing.

## 9. Open questions
- Should the details screen show status, reject reason, amount and total (currently omitted)?
- Should the list include pending applications from earlier cashes (they still block cash close but are hidden)?
- Should applications be scoped to the current advisor (seller_id)?
- Can a rejected application be resubmitted/edited, or must a new one be created?
- Should application amounts be validated against max amount / sales_limit at submission?
- After approval, is the credit's cash movement booked to the advisor's open cash by the server, and in which cash?
- Should submission land on the application (or the list) instead of the Sales tab?
