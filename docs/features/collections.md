# Collections (Recaudos)

## 1. Purpose
Daily collection route of the open cash session: list the loans (sales) the collector must visit, register a payment ("Pago") or a missed payment ("No pago") per loan, and request/consume supervisor approval codes ("llaves") for payments that cover too many installments.

## 2. Legacy files
- `src/app/(main)/(tabs)/collections.tsx` — route list, search, filter chips
- `src/app/(main)/(collection)/_layout.tsx` — headerless stack
- `src/app/(main)/(collection)/pay.tsx` — payment screen
- `src/app/(main)/(collection)/unpay.tsx` — missed-payment screen
- `src/screens/collection/CardCollection/index.tsx`, `styled.ts` — list card
- `src/screens/collection/CardInfo/index.tsx`, `styled.ts` — loan summary card used on pay/unpay
- `src/hooks/usePaymentApproval.ts` — approval-code logic
- `src/hooks/useSales.ts` — query/mutation wrappers (`useListSalesToCollect`, `useListUnscheduledSales`, `useSaleById`, `useCreatePayment`, `useListUnpayReasons`, `useCreateUnpay`, `useRequestPaymentApproval`, `useConfirmPaymentApproval`)
- `src/lib/queries/paymentApprovals.ts` — local approval rows
- `src/lib/queries/sales.ts` — `getSaleById`, `getPaymentLockReason`, `paymentLockReasonLabel`, `createPayment`, `deletePayment`, `listSalesToCollect`, `listUnscheduledSales`, `listUnpaymentReasons`, `createUnpayment`, and the private helpers `loadCashPaymentMaps`, `loadInstallmentsBySaleId`, `buildCollectionRows`, `compareCollectionRows`, `getExpectedSaleIds`
- `src/lib/queries/cash.ts` — `getCurrentCashOffline`, `createCashMovement` (used by payments)
- `src/lib/queries/units.ts` — `getUnit` (limits, payment_frequencies_config)
- `src/lib/queries/geoEvents.ts` — geo rows (see `geolocation.md`)
- `src/services/paymentApprovals.ts` — remote approval endpoints (not called by any screen)
- `src/contexts/NotificationsContext` — source of `payment_approval_review` notifications
- `src/lib/notifications/pendingRoute.ts` — notification → route mapping
- `src/utils/schema.ts` — `unpaySchema`, `otherPaymentSchema`, `keySchema`
- `src/utils/functions.ts` — `formatterCurrency`, `formatCustomerName`, `roundToN`, `sqliteDate`
- `src/utils/installments.ts` — `calculateSemaphore`, `semaphoreStatusFromDiff` (owned by the sales/semaphore spec)
- `src/utils/files.ts` — `processFileUri`, `generateStandardFilePath`
- `src/components/ImageUploader/index.tsx` — photo picking/compression
- `src/components/FilterChips`, `TextField` (`InputSearch`, `TextField` w/ `formatCurrency`, `InputSelect`, `InputTextArea`), `BottomSheet`, `ChipSemaphore`, `Toast`, `Spinner`
- `src/features/geolocation/*` — `useOperationLocation("payment" | "unpayment")`, `LocationChip`
- `src/i18n/labels.ts` — `frequencyLabel`, `installmentStatusLabel`, `paymentMethodLabel`
- `src/locales/*/collection.json`
- Entry points elsewhere: `src/app/(main)/(sales)/sale_details.tsx:428-437` and `src/screens/sales/CardSale/index.tsx:215-227` (push to pay), `src/app/(main)/(tabs)/home.tsx:83-85` (link to collections tab)

## 3. Screens

### 3.1 Collections tab — `/(main)/(tabs)/collections`
- Shows: app header, search box, one horizontal chip rail with three groups separated by dividers — status (Pendientes / Pagos / No pagos / Canceladas), frequency (daily/weekly/biweekly/monthly), and a standalone "No programados" chip — then a list of loan cards.
- Card shows: customer display name, "ID crédito: {consecutive}", status chip (color per status), frequency chip, installment amount, pending installments "pending/total", amount paid in this cash session, semaphore chip, remaining balance; buttons "Pago" and "No pago"; extra "Renovar" button when the loan is paid off.
- Actions: type to search (instant), toggle chips, pull to refresh, tap card → sale details, Pago → pay screen, No pago → unpay screen, Renovar → new sale for the customer.
- Loading: full-screen spinner on first load. Empty: centered "No hay recaudos pendientes." (also shown when the query fails, e.g. no open cash). Error: no dedicated state.

### 3.2 Pay — `/(main)/(collection)/pay?saleId&returnTo`
- Shows: header "Gestor de pagos" with back arrow, loan summary card (customer id/consecutive, sale created date-time, name, document, late days, total balance), optional lock warning box, payment type selector (Cuota / Total / Otro valor), amount section per mode, payment method selector (Efectivo / Electrónico), approval key field (only when approval is needed), photo uploader; bottom bar with location chip, primary button ("Registrar pago" or "Solicitar llave"/"Llave solicitada"), and "Cancelar".
- Loading: spinner while the sale loads. Not found: centered "Crédito no encontrado". Errors: toast.

### 3.3 Unpay — `/(main)/(collection)/unpay?saleId&returnTo`
- Shows: header, title "Registro de no pago", loan summary card, optional lock warning box, reason select (bottom sheet list of active reasons), comments textarea; bottom bar with location chip, "Registrar no pago", "Cancelar".
- Loading: spinner while sale or reasons load. Not found: "Crédito no encontrado". Errors: toast.

## 4. Flows

### 4.1 Register a payment from the route
1. Collections tab → tap "Pago" on a card → push `/(main)/(collection)/pay` with `saleId=<sale.id>`, `returnTo=/(main)/(tabs)/collections`.
2. Screen loads the sale (local DB; may call the server when the sale has no local installments).
3. User picks mode: Cuota (default; stepper of installments), Total (full allowed amount) or Otro valor (free integer amount).
4. User picks method (cash default / electronic) and optionally adds photos.
5. If approval is needed (see COLL-36) and no key is filled: tap "Solicitar llave" → local pending approval row created → alert "Llave solicitada". When the office approves, the key is auto-filled (from synced approval row or from push notification).
6. Tap "Registrar pago" → location acquired (if the org requires/asks) → local write → navigate back. Lists and sale detail refresh.

### 4.2 Register a missed payment
1. Collections tab → "No pago" → push `/(main)/(collection)/unpay` with `saleId`, `returnTo`.
2. Pick a reason (bottom sheet), optional comments.
3. "Registrar no pago" → location → local write → back.

### 4.3 Pay from sale details / sales list
1. Sale details "Pagar" → push pay with `saleId` and `returnTo=/(main)/(sales)/sale_details?saleID=<id>`; sales list card → push pay with `saleId` only.
2. Same as 4.1; on success always `back()` (returnTo is ignored).

### 4.4 Renew a paid-off loan
1. Card with status "Canceladas" shows "Renovar" → push `/(main)/(sales)/create_sale` with `customerId`.

### 4.5 Approval notification tap
1. Push with `type=payment_approval_review` and `sale_id` → routes to `/(main)/(sales)/sale_details?saleID=<sale_id>` (once tabs are mounted and cash is open).

## 5. Spec items

### Route list
- **COLL-01** Listing the route requires an open cash session; without one the list query fails with "No hay caja abierta" and the screen shows the empty message. `src/lib/queries/sales.ts:1324-1328`, `src/app/(main)/(tabs)/collections.tsx:88,198-207`
- **COLL-02** If the open cash has no snapshot row, the route list is empty. `src/lib/queries/sales.ts:1314-1322,1332-1335`
- **COLL-03** Route rows = union of the snapshot's `expected_sales_to_collect` sale ids and every sale that has a payment whose movement belongs to the current cash. `src/lib/queries/sales.ts:1339-1343`
- **COLL-04** Sales without a loaded customer are skipped. `src/lib/queries/sales.ts:1229-1232`
- **COLL-05** Row status: `cancelled` if total_amount > 0 and paid_amount ≥ total_amount; else `paid` if paid-this-cash > 0; else `unpaid` if a missed payment exists "today"; else `pending`. `src/lib/queries/sales.ts:1241-1248`
- **COLL-06** "Paid this cash" = sum of payment amounts whose cash movement has `cash_id` = current cash. `src/lib/queries/sales.ts:1163-1187,1234`
- **COLL-07** "Missed payment today" (list) = any `sale_unpayments` row for the sale with `created_at ≥ cash.opened_at` (string comparison, not filtered by cash_id). `src/lib/queries/sales.ts:1175-1191`
- **COLL-08** Row figures: installment value = total_amount / installments_count (count 0 → 1); displayed installment amount = round to 2 decimals; paid installments = round2(paid_amount / installment value); pending installments = round2(installments_count − paid installments). `src/lib/queries/sales.ts:1250-1255`
- **COLL-09** Route order: rows with `route_order` first, ascending; rows without it after; ties among rows without route_order by sale `created_at` ascending. `src/lib/queries/sales.ts:1291-1312,1370`
- **COLL-10** Each row carries `is_scheduled` = sale id is in the snapshot. `src/lib/queries/sales.ts:1283,1367`
- **COLL-11** Default filter on open: status = [pending], no frequency, unscheduled off. `src/app/(main)/(tabs)/collections.tsx:85`
- **COLL-12** Search is trimmed; name/alias matching is accent- and case-insensitive (NFD, strip `\p{M}`, lowercase) against "first last" and alias; document number and customer consecutive are matched as raw substrings. `src/app/(main)/(tabs)/collections.tsx:37-48,107-113`
- **COLL-13** Chip groups: within status (and within frequency) selection is OR; across groups AND; an empty group does not filter. `src/app/(main)/(tabs)/collections.tsx:50-74`
- **COLL-14** When any frequency chip is selected, rows whose sale has no payment_frequency are excluded. `src/app/(main)/(tabs)/collections.tsx:64-70`
- **COLL-15** Toggling a chip toggles membership in its group; the unscheduled chip toggles a boolean. `src/app/(main)/(tabs)/collections.tsx:174-196`
- **COLL-16** Unscheduled source list is fetched only while the chip is on; it contains active sales (`is_active=1`) not in the snapshot, built and sorted like the route; empty if no snapshot; fails without open cash. `src/hooks/useSales.ts:80-86`, `src/lib/queries/sales.ts:1379-1418`
- **COLL-17** With the unscheduled chip on, the list = route rows + unscheduled rows not already in the route (route row wins on duplicate sale id), then only rows with `is_scheduled=false` are kept before status/frequency filtering. `src/app/(main)/(tabs)/collections.tsx:98-104,55-57`
- **COLL-18** Chip counts are computed over the searched set (before chip filtering). Unscheduled count = searched rows with `is_scheduled=false`; status/frequency counts include only unscheduled rows while the unscheduled chip is on. `src/app/(main)/(tabs)/collections.tsx:128-140`
- **COLL-19** The unscheduled chip shows no count until its list has been fetched once. `src/app/(main)/(tabs)/collections.tsx:165-171`
- **COLL-20** Pull-to-refresh refetches the route, and the unscheduled list only if its chip is on; refresh indicator is not shown during the initial load. `src/app/(main)/(tabs)/collections.tsx:142-147`

### Card
- **COLL-21** Card balance = sale.total_amount − sale.paid_amount (not clamped); "Pago" figure = paid this cash; pending = "pending_installments_count/total_installments_count"; loan id shows consecutive or "-". `src/screens/collection/CardCollection/index.tsx:155-173`
- **COLL-22** Status chip colors: pending=info, paid=success, unpaid=error, cancelled=success; label from installment-status labels. `src/screens/collection/CardCollection/index.tsx:30-49,116-126`
- **COLL-23** Tapping the card opens sale details with `saleID`; "Pago" opens pay and "No pago" opens unpay, both with `saleId` and `returnTo=/(main)/(tabs)/collections`. `src/screens/collection/CardCollection/index.tsx:147-153,166`
- **COLL-24** "Renovar" is shown only when status = cancelled and opens create_sale with `customerId`; "Pago"/"No pago" are always shown (also for cancelled). `src/screens/collection/CardCollection/index.tsx:214-240`

### Pay screen — amounts
- **COLL-25** Allowed payment = (total_amount − paid_amount) + amount already paid on this sale in the current cash (because a new payment replaces today's payment, COLL-45). `src/lib/queries/sales.ts:295-316,404`
- **COLL-26** Installment amount = round2(total_amount / installments_count); allowed installment count = ceil(allowed payment / installment amount). `src/lib/queries/sales.ts:291-293,405`
- **COLL-27** Summary card total balance = pending_installments_amount = max(total − paid, 0); late days = |semaphore diff| when diff < 0 else 0; customer id shows consecutive, else document, else "-". `src/screens/collection/CardInfo/index.tsx:302-309`, `src/lib/queries/sales.ts:400,403`
- **COLL-28** Quote mode (default): installments start at 1; max installments = max(allowed installment count, 1); amount = min(min(n, max) × installment amount, allowed payment). `src/app/(main)/(collection)/pay.tsx:72,75,91-95`
- **COLL-29** Installment stepper: "−" floors at 1, "+" caps at max; typed input strips non-digits, empty/NaN → 1, then clamps to [1, max]. `src/app/(main)/(collection)/pay.tsx:264-284`
- **COLL-30** Total mode amount = allowed payment. `src/app/(main)/(collection)/pay.tsx:98-101,289-296`
- **COLL-31** Other mode: input keeps digits only (integer amounts); amount > allowed payment on submit → error toast "El valor no puede superar el saldo pendiente" and nothing is saved. `src/app/(main)/(collection)/pay.tsx:163-170`, `src/components/TextField/index.tsx:90-93`
- **COLL-32** Switching mode resets the "other" amount field (installment count is kept). `src/app/(main)/(collection)/pay.tsx:183-186`
- **COLL-33** Submit is disabled when the sale is locked, or: quote amount ≤ 0 (quote), allowed ≤ 0 (total), or form invalid / allowed ≤ 0 / entered ≤ 0 (other). `src/app/(main)/(collection)/pay.tsx:197-200`
- **COLL-34** Defensive messages: quote amount ≤ 0 → info toast "No hay cuotas pendientes por pagar"; total with allowed ≤ 0 → info toast "El crédito ya está saldado". `src/app/(main)/(collection)/pay.tsx:147-161`
- **COLL-35** Payment method defaults to cash; options cash | electronic. `src/app/(main)/(collection)/pay.tsx:73,313-327`

### Lock
- **COLL-36** A sale is locked when it is finished AND (a newer sale exists for the same customer → `renewed`, else a pending presale exists for the customer → `pending_application`); unfinished sales are never locked. `src/lib/queries/sales.ts:481-514`
- **COLL-37** Locked sale: pay and unpay screens show a warning box with the localized lock reason and disable submit; the data layer also rejects with the same message. `src/app/(main)/(collection)/pay.tsx:194-226`, `src/app/(main)/(collection)/unpay.tsx:142-194,216`, `src/lib/queries/sales.ts:890-892,1432-1434`

### Approval codes
- **COLL-38** Approval is needed when the unit's `payment_frequencies_config[sale.payment_frequency].max_payment_limit` is set and the installment count of the payment exceeds it. Installment count used by the screen: quote → selected n; total → allowed installment count (min 1); other → ceil(amount / installment amount) (1 if installment amount is 0). `src/hooks/usePaymentApproval.ts:74-79`, `src/app/(main)/(collection)/pay.tsx:103-106`
- **COLL-39** When approval is needed and the key is empty, the primary button is "Solicitar llave" (label "Llave solicitada" after a request); otherwise "Registrar pago". `src/app/(main)/(collection)/pay.tsx:346-359`
- **COLL-40** Requesting a key inserts a local `payment_approvals` row (status pending, random 4-digit code 1000–9999, sale, count, amount, unit/org, current cash id, is_used 0) unless a pending row for the same sale with amount within ±0.1 exists; then shows an alert "Llave solicitada" and marks it requested. `src/lib/queries/paymentApprovals.ts:194-236`, `src/hooks/usePaymentApproval.ts:81-86`
- **COLL-41** Whenever sale id / amount / needs-approval change and approval is needed, the key is auto-filled from a local approved, unused approval for the sale in the unit with amount within ±0.1; if none, the key is cleared and the "requested" flag reset. `src/hooks/usePaymentApproval.ts:110-124`, `src/lib/queries/paymentApprovals.ts:151-171`
- **COLL-42** The key is also auto-filled from the most recent notification of type `payment_approval_review` with `approved=true`, a string `code`, and matching `sale_id`. `src/hooks/usePaymentApproval.ts:89-108`
- **COLL-43** On save, the data layer recomputes need-for-approval as ceil(amount / installment amount) > max_payment_limit; if needed and a key was sent, it must match an `approved` approval for the sale (latest first) whose amount differs from the payment by ≤ 1, else error "invalid code" / "invalid amount"; the approval is then marked used. `src/lib/queries/sales.ts:919-958`

### Payment write
- **COLL-44** Save validations, in order: sale exists, not locked, amount > 0, amount ≤ allowed payment, an open cash exists. `src/lib/queries/sales.ts:884-910`
- **COLL-45** Saving a payment first creates its cash movement, then deletes every existing payment of the sale in the current cash (reverting paid_amount, reopening the sale and deleting each payment's movement and movement files) and every missed payment of the sale in the current cash — i.e. one payment per sale per cash session; a new one replaces the old. `src/lib/queries/sales.ts:960-1007,1638-1697`
- **COLL-46** The payment movement is type `income`, category `payment`, description literal `Pago de venta`, no movement type, amount = payment amount, coordinates from geo. `src/lib/queries/sales.ts:960-975`
- **COLL-47** The payment row stores amount, payment_date = now (ISO UTC), method (default cash), current cash id. `src/lib/queries/sales.ts:1014-1025`
- **COLL-48** Sale update: paid_amount += amount; if paid_amount ≥ total_amount → status `completed`, is_active 0, finished_at now; else status `in_progress`, is_active 1. `src/lib/queries/sales.ts:1027-1041`
- **COLL-49** Location is acquired right before the write; if the geolocation policy blocks (required mode), the save silently stops; a geo event (`payment`) is stored when a location is present. `src/app/(main)/(collection)/pay.tsx:138-141`, `src/lib/queries/sales.ts:1043-1055`
- **COLL-50** Photos: gallery up to 5 / camera up to 3 per pick, resized to max 1024 px and saved as WEBP at 0.5 quality; after the payment transaction each is queued for upload and linked to the payment's movement under the `sale_payments` folder. `src/components/ImageUploader/index.tsx:29-64,92-96,127-131`, `src/lib/queries/sales.ts:1060-1080`
- **COLL-51** On success the screen goes back; on failure a toast shows the error message or "No se pudo registrar el pago. Intenta nuevamente." `src/app/(main)/(collection)/pay.tsx:122-126,142-144`
- **COLL-52** After a payment or missed payment, the route list, unscheduled list, sales lists and that sale's detail are refreshed. `src/hooks/useSales.ts:88-124`

### Missed payment
- **COLL-53** Reason options = active `unpayment_reasons` (`is_active=1`), label = name; reason is required ("reason.required"); comments optional with no length limit. `src/lib/queries/sales.ts:1420-1424`, `src/utils/schema.ts:96-101`, `src/app/(main)/(collection)/unpay.tsx:54-57`
- **COLL-54** Save validations: sale exists, not locked, open cash exists. `src/lib/queries/sales.ts:1426-1440`
- **COLL-55** Saving a missed payment deletes the existing missed payment of the sale in the current cash and every payment of the sale in the current cash (reverting amounts and movements), then inserts the new missed payment (reason, comments or "", cash id, created_at now). `src/lib/queries/sales.ts:1448-1493`
- **COLL-56** A geo event (`unpayment`) is stored when a location is present; required-mode block silently stops the save. `src/app/(main)/(collection)/unpay.tsx:110-113`, `src/lib/queries/sales.ts:1495-1507`
- **COLL-57** Success → back; failure → toast with error message or "No se pudo registrar el no pago. Intenta nuevamente."; back/cancel clears the form. `src/app/(main)/(collection)/unpay.tsx:115-128,145-149`

## 6. Data
- PowerSync tables read: `sales`, `customers`, `sale_installments`, `sale_payments`, `sale_unpayments`, `unpayment_reasons`, `unit_cash`, `cash_snapshots` (`expected_sales_to_collect` JSON array of sale ids), `unit_cash_movements`, `units` (`payment_frequencies_config` JSON, `near_late_days`, `late_days`, `advance_days`), `presales` (lock), `payment_approvals`, `sale_files`.
- PowerSync tables written: `unit_cash_movements` (payment movement), `unit_cash_movement_files`, `sale_payments` (insert/delete), `sale_unpayments` (insert/delete), `sales` (paid_amount/status/is_active/finished_at/updated_at), `payment_approvals` (insert pending; set is_used), `geo_events`, attachment queue.
- API endpoints: `GET /sales/...` via `getRemoteSale(id)` (only when no local installments; payments/unpayments/semaphore). Defined but unused: `POST /sales/mobile/request-payment-approval {sale_id, count, amount}`, `POST /sales/mobile/confirm-payment-approval {sale_id, code, amount}`, `GET /sales/mobile/list-payment-approvals`.
- Query keys: `["sales_to_collect"]`, `["sales_to_collect","unscheduled"]`, `["sales", id]`, `["sales"]`, `["unpay_reasons"]`, `["unit"]` (via useUnit).
- AsyncStorage: `@data_unit` (`advisor_id` for geo events and movement advisor).
- Enums: collection status `pending|paid|unpaid|cancelled`; frequency `daily|weekly|biweekly|monthly`; method `cash|electronic`; lock `renewed|pending_application`; approval status `pending|approved|rejected`.

## 7. Offline / connectivity behavior
- All reads and writes are local (PowerSync); payments/missed payments work offline and sync later.
- Approval requests are local rows uploaded by sync; approval arrives by sync (status → approved) or push notification. No online confirmation step.
- `getSaleById` (used by pay/unpay screens and by both save paths) calls the server when the sale has no local installments; offline it falls back to stored semaphore data.
- Upload errors returned by the server are logged and the batch is still marked complete (see `src/lib/powersync/connector.ts:96-107`) — rejected writes are dropped silently.

## 8. Native / Expo touchpoints
- expo-image-picker (gallery/camera permissions), expo-image-manipulator (resize/WEBP), expo-file-system (file info), expo-location (lazy, via geolocation feature), push notifications (approval auto-fill), native `alert()` on approval request, @gorhom/bottom-sheet.

## 9. Open questions
- Is "one payment per sale per cash session, new replaces old" the intended business rule? A second partial collection the same day silently overwrites the first.
- Should a missed payment really delete the day's payment without confirmation?
- Should the server (not the device) generate approval codes? Should save be rejected when approval is needed but no code is supplied (data layer currently allows it)?
- Which tolerance is correct for matching approval amounts: ±0.1 (lookup) or ±1 (validation)?
- Should "Pago"/"No pago" be hidden for paid-off (cancelled) rows?
- Should `returnTo` drive post-save navigation (it is ignored)?
- "Receipts/sharing": no receipt generation or sharing exists in the legacy app — is it required in v2?
- Should "missed payment today" be scoped by cash id (as writes are) instead of `created_at ≥ opened_at`?
