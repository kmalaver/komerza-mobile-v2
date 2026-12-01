# Sales (Créditos)

## 1. Purpose
Lets a field advisor disburse credits ("ventas"/"créditos") to customers from the open cash, view the credits that belong to the current cash session, inspect a credit's balance/installments/semaphore/history, edit an unpaid credit, and renew a finished one. All writes are local-first (PowerSync) and work offline.

## 2. Legacy files
- `src/app/(main)/(tabs)/sales.tsx` — Sales tab (list, search, filter chips)
- `src/app/(main)/(sales)/_layout.tsx` — stack, no headers
- `src/app/(main)/(sales)/create_sale.tsx` — create credit / send to review
- `src/app/(main)/(sales)/edit_sale.tsx` — edit credit
- `src/app/(main)/(sales)/sale_details.tsx` — credit details + history
- `src/screens/sales/CardSale/index.tsx`, `styled.ts` — list card
- `src/screens/sales/HistoryCard/index.tsx`, `styled.ts` — payment history row
- `src/components/FilterChips/index.tsx` — chip rail
- `src/components/ChipSemaphore/index.tsx` — semaphore chip
- `src/components/CardUser/index.tsx` — customer header card on details
- `src/components/ActionCard`, `Header`, `Spinner`, `Loader`, `Modal`, `Toast`, `BottomSheet`, `TextField` (incl. `InputSearch`, `InputSelect`, `InputTextArea`), `ImageUploader`, `AttachmentManager`, `Buttons`, `Typography`
- `src/hooks/useSales.ts`, `src/hooks/useUnits.ts`, `src/hooks/useCash.ts` (`useCurrentCashOffline`), `src/hooks/useCustomers.ts` (`useCustomerById`), `src/hooks/useRefreshOnFocus.ts`
- `src/lib/queries/sales.ts` — listCashSales, withSalesSemaphore, getSaleById, hasActiveSale, getPaymentLockReason, createSale, updateSale, createPayment (sale-side effects), validateSaleData, generateLocalInstallments, deletePayment
- `src/lib/queries/cash.ts` — getCurrentCashOffline, computeOpenCashAmount, createCashMovement
- `src/lib/queries/units.ts` — getUnit
- `src/lib/queries/files.ts` — attachEntityFiles, deleteEntityFiles
- `src/lib/queries/geoEvents.ts` — insertGeoEvent, geoCoordinates
- `src/lib/powersync/schema.ts`, `connector.ts`, `system.ts`
- `src/services/sales.ts` — getRemoteSale; `src/services/instance.ts` — axios instance
- `src/utils/installments.ts` — installment dates + semaphore
- `src/utils/salesValidation.ts` — direct-sale eligibility
- `src/utils/schema.ts` — `salesSchema`
- `src/utils/functions.ts` — formatterCurrency, roundToN, sqliteDate, formatCustomerName
- `src/utils/files.ts` — processFileUri, generateStandardFilePath, mapEntityFiles
- `src/features/identity-verification` (useIdentityGate, canContinue), `src/features/geolocation` (useOperationLocation, LocationChip)
- `src/lib/notifications/pendingRoute.ts` — push routes into sale details
- `src/types/sales.d.ts`, `src/types/units.d.ts`
- `src/i18n/labels` (frequencyLabel, weekdayLabel, loanCardStatusLabel), `src/locales/*/loans.json`, `errors.json`, `validation.json`, `common.json`
- Entry points from other features: `src/contexts/NewClientContext.tsx:105`, `src/screens/registered_client/CustomerCard/index.tsx:49`, `src/app/(main)/(sales)/customer_details.tsx:244`, `src/screens/collection/CardCollection/index.tsx:235`, `src/app/(main)/(sales)/new_client.tsx:167`

## 3. Screens

### 3.1 Sales tab — `/(main)/(tabs)/sales`
- Shows: app header; two action cards "New client" (→ `/(main)/(sales)/new_client`) and "Registered client" (→ `/(main)/(sales)/registered_client`); search box; one horizontal chip rail with scope chips "Created today" / "Paid off" (divider) and payment chips "With payment" / "Without payment", each with a count; list of credit cards.
- Data: credits of the currently open cash only (created in it, or paid off in it).
- Actions: type to search (instant, no debounce); toggle chips; pull-to-refresh; tap card → details; "Pay" button on card → pay screen (collections feature).
- Loading: full spinner on first load. Pull-to-refresh spinner only on subsequent refetches.
- Error: message of the error (e.g. "No hay caja abierta.") or generic "No se pudieron cargar los créditos." + Retry button. No retry on failure.
- Empty: "No hay créditos en esta caja."
- Re-queries when tab regains focus (not on first focus).

### 3.2 Credit card (list item)
- Customer name as "(alias) First Last"; "ID crédito: <sale consecutive>" (blank until the server assigns it).
- Status chip: Active / With payment / Paid off / Void; frequency chip.
- Installment value, installments count, paid (or "-"), semaphore chip (absolute days), balance.
- "Pay" button only when status is Active.

### 3.3 Create credit — `/(main)/(sales)/create_sale?customerId=<id>`
- Shows: back, title "Nuevo crédito", customer name + "ID <customer consecutive or document>", frequency select (enabled frequencies only), amount (currency-formatted, digits only), interest %, installments count, payment day select (hidden for daily; weekday list for weekly; weekday list + "Quincena fija (15 y 30)" for biweekly; 1–31 for monthly), read-only installment value, comments, image uploader, location chip.
- Validation boxes: "No puedes crear un crédito" when customer already has an active credit or a credit in this cash; "Solo puedes enviar a estudio" + reasons when not eligible for direct sale.
- Primary button label: "No se puede crear el crédito" (disabled) / "Registrar crédito" / "Enviar a estudio". Press validates form, refreshes unit config, opens the action modal.
- Action modal: eligible → two actions "Enviar a estudio" (primary) and "Registrar crédito"; not eligible → reasons + only "Enviar a estudio".
- No-images modal before any submit with zero images: "Agregar imágenes" (opens gallery) / "Continuar sin imágenes".
- Loading: full loader while unit, customer, or active-sale check load.
- Error: toast with the thrown message or generic create/review error.
- Cancel / back: resets form and images, goes back.

### 3.4 Edit credit — `/(main)/(sales)/edit_sale?saleID=<id>`
- Shows: frequency, amount, interest, installments, payment day, read-only installment value, comments, photos (existing + new; existing deletable only if created during the open cash).
- Prefilled from the credit; if the credit has any payment it immediately redirects (replace) to details.
- Save disabled while form invalid or credit has payments; shows loading while saving.
- Loading: spinner. Not found: "Crédito no encontrado". Error: toast, stays on screen.

### 3.5 Credit details — `/(main)/(sales)/sale_details?saleID=<id>`
- Customer card (loan consecutive or customer consecutive, date, name, document, Edit customer button gated by unit `can_edit_customer`, inert share button; tap → customer_details).
- Tabs "Detalles" / "Historial de pagos".
- Details: created date, last payment date, balance (big), progress bar % paid, "Pagado X / Total Y", disbursed amount, total with interest, installments count, pending installments "p/N", installment value, interest % (1 decimal), arrears semaphore chip, photos (read-only).
- History: payments (incl. synthetic "Pago inicial" when initial_paid_amount > 0) and missed payments ("No pago") merged newest-first; payment rows expand to show amount, pending installments after it, pending balance after it; missed-payment rows expand to show reason and comments. Empty: "Sin historial de pagos."
- Bottom actions: "Pagar crédito" (always), "Editar crédito" (no payments and not from a pre-sale), "Renovar crédito" (when credit inactive).
- Loading: spinner. No error/not-found state (renders blank fields).

## 4. Flows

### 4.1 Browse credits of the cash
1. Open Sales tab → loads credits of open cash; default chips: scope "Created today" selected, no payment chip.
2. Type in search → list and chip counts filter by customer.
3. Toggle chips → list filtered (counts don't change with chips, only with search).
4. Tap card → push `/(main)/(sales)/sale_details` `{ saleID }`.
5. Tap "Pay" on card → push `/(main)/(collection)/pay` `{ saleId }`.

### 4.2 Create a direct credit
1. Sales tab → New client (customer feature) or Registered client → pick customer → push `/(main)/(sales)/create_sale` `{ customerId }`. Also reachable from customer details, collection card renew, sale details renew.
2. Screen loads unit config, customer, and "has active sale" check; preselects first enabled frequency with its default interest and installments.
3. User edits fields; installment value recalculates live.
4. Press primary → form validated → unit refetched → action modal.
5. Choose "Registrar crédito" → if no images, no-images modal → continue.
6. Identity gate for the customer (trigger "credit"); if blocked/cancelled → stop; if `allow_as_presale` → goes to the pre-sale path instead (see pre-sales.md).
7. Location acquisition (mode from org policy; required mode may stop here).
8. Credit written locally → `replace` to `/(main)/(sales)/sale_details` `{ saleID: <new id> }`.
9. On error → toast, stay.

### 4.3 Edit a credit
1. Details → "Editar crédito" → push `/(main)/(sales)/edit_sale` `{ saleID }`.
2. If credit has payments → replace to details.
3. User edits; Save → images processed → update written → sale query refetched → `replace` to details `{ saleID }`.

### 4.4 Renew
1. Details of an inactive credit → "Renovar crédito" → push `/(main)/(sales)/create_sale` `{ customerId }` (same as 4.2; renewal flag is computed automatically).

### 4.5 From push notification
1. `payment_approval_review` with `sale_id` → `/(main)/(sales)/sale_details` `{ saleID }`.
2. `presale_review` approved with `sale_id` → `/(main)/(sales)/sale_details` `{ saleID }`.

## 5. Spec items

### List / filters / search
- SALE-01: The list contains only credits linked to the open cash: created in it (sale.cash_id = cash.id) OR finished AND having a payment whose cash movement belongs to the cash. `src/lib/queries/sales.ts:72-97`
- SALE-02: Payments are attributed to a cash through their cash movement's cash_id, never through the payment's own cash_id. `src/lib/queries/sales.ts:78-86`
- SALE-03: A credit both created and paid off in the same cash appears once with both flags created_in_cash=true and finished_in_cash=true. `src/lib/queries/sales.ts:101-109`
- SALE-04: With no open cash, loading the list fails with "No hay caja abierta." and the screen shows that message and a Retry button; the query is not retried automatically. `src/lib/queries/sales.ts:64-67`, `src/hooks/useSales.ts:10-18`, `src/app/(main)/(tabs)/sales.tsx:217-223`
- SALE-05: Sort order is newest activity first, where activity = finished_at if the credit was paid off in this cash, else created_at (string compare, descending). `src/lib/queries/sales.ts:154-158`
- SALE-06: Default filter on open: scope "today" selected, no payment filter. `src/app/(main)/(tabs)/sales.tsx:102`
- SALE-07: Scope chips combine with OR: "today" keeps created_in_cash, "finished" keeps finished_in_cash; none selected = all. `src/app/(main)/(tabs)/sales.tsx:58-62`
- SALE-08: Payment chips combine with OR and always restrict to created_in_cash credits: "with_payment" = paid_amount > 0, "without_payment" = paid_amount ≤ 0/null; none selected = no restriction. `src/app/(main)/(tabs)/sales.tsx:36,66-72`
- SALE-09: Scope group and payment group combine with AND. `src/app/(main)/(tabs)/sales.tsx:52-75`
- SALE-10: Chip counts are computed over the searched (not chip-filtered) set: today = created_in_cash count; finished = finished_in_cash count; with/without payment counted only among created_in_cash. Counts may overlap. `src/app/(main)/(tabs)/sales.tsx:128-140`
- SALE-11: Tapping a chip toggles it in its own group only. `src/app/(main)/(tabs)/sales.tsx:176-194`
- SALE-12: Search trims the query, is case- and accent-insensitive (NFD, combining marks removed), and matches substring of "first last", customer alias, document number (raw), or customer consecutive. Credits without customer never match. Empty query = no filtering. `src/app/(main)/(tabs)/sales.tsx:38-50,108-114`
- SALE-13: The list re-queries when the tab regains focus, but not on its first focus. `src/app/(main)/(tabs)/sales.tsx:174`, `src/hooks/useRefreshOnFocus.ts`
- SALE-14: Empty list shows "No hay créditos en esta caja." `src/app/(main)/(tabs)/sales.tsx:81-93`

### Card
- SALE-15: Card status: finished_at set → "paid_off"; else is_active = 0 → "void"; else 0 < paid < total → "active_with_payment"; else "active". `src/screens/sales/CardSale/index.tsx:136-141`
- SALE-16: Card installment value = round(total_amount / (installments_count || 1), 2); installments shown = installments_count || 1. `src/screens/sales/CardSale/index.tsx:154-158`
- SALE-17: Card balance = total_amount − paid_amount (not clamped). `src/screens/sales/CardSale/index.tsx:159`
- SALE-18: Card "Paid" shows "-" when paid_amount is 0. `src/screens/sales/CardSale/index.tsx:197`
- SALE-19: Card "Pay" button shown only when status is "active". `src/screens/sales/CardSale/index.tsx:164,215-229`
- SALE-20: Semaphore chip shows the absolute value of semaphore_days, colored by status (advanced=info, on_time=green, near_late=warning, late=error); hidden when semaphore missing. `src/components/ChipSemaphore/index.tsx:43-53`, `src/screens/sales/CardSale/index.tsx:204-206`
- SALE-21: Customer display name = "(alias) first last" when alias present, else "first last", else "-". `src/utils/functions.ts:223-230`

### Create — form & eligibility
- SALE-22: Frequency options are the unit's enabled frequencies in order daily, weekly, biweekly, monthly. `src/app/(main)/(sales)/create_sale.tsx:72-81`
- SALE-23: On load, the form preselects the first enabled frequency and its configured interest_rate and installments_count; this happens only once per screen. `src/app/(main)/(sales)/create_sale.tsx:321-342`
- SALE-24: Changing frequency overwrites interest and installments with that frequency's configured defaults. `src/app/(main)/(sales)/create_sale.tsx:344-351`
- SALE-25: Amount input keeps digits only (no decimals) and displays formatted in the unit currency. `src/components/TextField/index.tsx:90-108`
- SALE-26: Amount required and must be a number > 0 ("El valor del crédito es requerido" / "El valor debe ser un número mayor a 0"). `src/utils/schema.ts:77`
- SALE-27: Frequency required. `src/utils/schema.ts:82`
- SALE-28: Installments count must not exceed amount (numeric compare). `src/utils/schema.ts:89-91`
- SALE-29: Installment value field = (amount + amount × interest/100) / installments, 2 decimals, recalculated whenever amount, interest, installments are all non-empty; read-only. `src/app/(main)/(sales)/create_sale.tsx:307-319`
- SALE-30: When installment value present it must be > 0. `src/utils/schema.ts:86-88`
- SALE-31: Payment day field hidden for daily; options weekday 0–6 (Sun–Sat) for weekly; weekdays + value 15 "fixed 15 and 30" for biweekly; 1–31 for monthly. Optional. `src/app/(main)/(sales)/create_sale.tsx:82-95,451-461`
- SALE-32: Direct-sale eligibility reasons: amount ≤ 0; amount > 999,999,999; unit.sales_limit > 0 and amount > sales_limit; frequency disabled (stops further checks); installments ≤ 0; fixed installments (config count > 0 and not modifiable) ≠ input; interest modifiable and < 0; interest not modifiable and ≠ configured. Eligible iff no reasons. `src/utils/salesValidation.ts:25-77`
- SALE-33: Eligibility uses truncated installments and treats non-numeric amount/interest as 0. `src/app/(main)/(sales)/create_sale.tsx:353-368`
- SALE-34: Customer "has active sale" = has any unfinished credit (any cash) OR any credit created in the open cash. `src/lib/queries/sales.ts:450-472`
- SALE-35: If the customer has an active sale, the primary button is disabled with "No se puede crear el crédito", the "cannot create" box shows, and no action modal exists. `src/app/(main)/(sales)/create_sale.tsx:370-372,479-486,500-514`
- SALE-36: Direct sale allowed only if eligible and no active sale; otherwise only "send to review" is offered and the reasons are listed (active-sale reason first). `src/app/(main)/(sales)/create_sale.tsx:371-378,515-549`
- SALE-37: Pressing primary validates the form, refetches unit config, then opens the action modal. `src/app/(main)/(sales)/create_sale.tsx:504-507`
- SALE-38: Submitting with zero images first shows the no-images modal; "Continuar sin imágenes" proceeds with the pending submit; "Agregar imágenes" closes modals and opens the gallery. `src/app/(main)/(sales)/create_sale.tsx:269-282,551-573`
- SALE-39: Identity gate runs before submit; if status not in {not_required, verified, allow_as_presale} the submit stops; `allow_as_presale` forces the pre-sale path even when "Registrar" was chosen. `src/app/(main)/(sales)/create_sale.tsx:253-267`, `src/features/identity-verification/domain/rules.ts:39-41`
- SALE-40: Location is acquired right before the local write (kind "sale"); if it says not to proceed, nothing is written. A captured location is attached to the request. `src/app/(main)/(sales)/create_sale.tsx:186-191`
- SALE-41: Modal action buttons are disabled while a create is pending or location is being acquired. `src/app/(main)/(sales)/create_sale.tsx:530,536,544,569`
- SALE-42: On success: modal closed, images cleared, form reset, navigation replaces to sale details of the new id. `src/app/(main)/(sales)/create_sale.tsx:191-197`
- SALE-43: On failure: toast with the error message, or "No se pudo registrar el crédito." `src/app/(main)/(sales)/create_sale.tsx:198-201`
- SALE-44: Request payload: amount (number), interest_rate (number, NaN→0), installments_count (number), payment_frequency, payment_day (number or omitted when empty), payment_start_date (always omitted by UI), comments ("" default), customer_id, total_amount = amount × (1 + interest/100), files. `src/app/(main)/(sales)/create_sale.tsx:168-184`

### Create — local write rules
- SALE-45: Create fails with "El cliente es obligatorio…" without customer_id, and "No hay caja abierta." without open cash. `src/lib/queries/sales.ts:524-530`
- SALE-46: Server-side-equivalent validation on create: amount > 0; ≤ 999,999,999; ≤ sales_limit when > 0; frequency enabled; installments > 0; fixed installments equal; non-modifiable interest equal. Errors are the `errors:sale.*` messages. `src/lib/queries/sales.ts:1083-1116`
- SALE-47: total_amount stored = amount + amount × interest_rate / 100 (client-sent total ignored). `src/lib/queries/sales.ts:534-535`
- SALE-48: is_renewal = 1 iff the customer already has at least one credit (any status), else 0. `src/lib/queries/sales.ts:537-542`
- SALE-49: Inside one transaction: reject "customerHasActive" if the customer has an unfinished credit; reject "customerHasInCash" if the customer has any credit in the open cash. `src/lib/queries/sales.ts:544-563`
- SALE-50: Creating a credit inserts an "outcome" cash movement of category "sale", description "Venta" (stored literal), amount = principal (not total), with geo coordinates if any. `src/lib/queries/sales.ts:565-576`
- SALE-51: Credit row: new uuidv7 id, org/unit from unit, seller_id = advisor id from stored unit data, installments_count (0 if missing), interest_rate (0 if missing), paid_amount 0, is_active 1, status "in_progress", cash_id = open cash, movement_id, payment_start_date/payment_day or null, created_at = updated_at = now ISO. `src/lib/queries/sales.ts:578-601`
- SALE-52: Installment calendar rows (index 1..N, expected_date YYYY-MM-DD) are generated in the same transaction; none when installments ≤ 0. `src/lib/queries/sales.ts:603-612,1122-1156`
- SALE-53: When a location is present, a geo event of type "sale" referencing the credit is inserted in the same transaction. `src/lib/queries/sales.ts:614-627`
- SALE-54: Each attached image is saved to the attachment queue at path `<org>/sales/<file>`-style standard path and linked via a sale_files row with metadata {size, uploaded_by, content_type, original_name}; done after the transaction. `src/lib/queries/sales.ts:630-654`
- SALE-55: After create, cached "sales" queries are invalidated. `src/hooks/useSales.ts:43-52`

### Installment calendar
- SALE-56: Start date = payment_start_date (parsed as local YYYY-MM-DD) if given, else creation date + 1 day. `src/utils/installments.ts:170-181`
- SALE-57: Daily: installment i on start + (i−1) days (every calendar day). `src/utils/installments.ts:125-127`
- SALE-58: Weekly with payment day d: first date = next occurrence of weekday d on/after start (same day allowed); then every 7 days. Without payment day: start + 7(i−1). `src/utils/installments.ts:113-131`
- SALE-59: Biweekly with weekday d (0–6): first date = occurrence of d at least 7 and at most 13 days after start; then every 14 days. `src/utils/installments.ts:113-119,133-135`
- SALE-60: Biweekly with payment day > 6 ("fixed 15 and 30"): dates alternate 15th and min(30, last day of month); first is the 15th if start day ≤ 15, otherwise the 30th/last of that month. `src/utils/installments.ts:42-71,93-96`
- SALE-61: Monthly with payment day p: day min(p, last day of month) each month starting at start's month, shifted one month if that first candidate is before start. Without payment day: start + (i−1) months. `src/utils/installments.ts:100-152`
- SALE-62: Unknown frequency falls back to daily. `src/utils/installments.ts:154-157`

### Semaphore / arrears
- SALE-63: paid installments = round(paid_amount / (total_amount / (installments_count || 1)), 2). `src/lib/queries/sales.ts:132-133`
- SALE-64: Expected installments = count of installments with expected_date ≤ cutoff (cutoff = finished_at date if finished, else today), plus floor((cutoff − last expected date) / period) when past the last one; period 1/7/14/30 days for daily/weekly/biweekly/monthly. `src/utils/installments.ts:211-244`
- SALE-65: Daily, unfinished credits with ≥1 expected installment and no payment/missed-payment in the current cash get +1 grace. List always assumes no activity; details use real activity. `src/utils/installments.ts:249-250`, `src/lib/queries/sales.ts:141,343`
- SALE-66: diff = floor(paid − expected + grace). Status: diff ≥ advance_days and advance_days > 0 → advanced; else lag = −diff; lag ≥ late_days → late; lag ≥ near_late_days → near_late; else on_time. Unit thresholds default to 0. `src/utils/installments.ts:252-273`
- SALE-67: A finished credit with stored_semaphore_days uses that stored diff for its status (customer history); a credit with neither stored diff nor local installments gets no semaphore. `src/lib/queries/sales.ts:169-221`

### Details
- SALE-68: Details balance = max(total − paid, 0) where total = total_amount ?? amount ?? 0. `src/app/(main)/(sales)/sale_details.tsx:145-147`
- SALE-69: Percent paid = clamp(paid / total × 100, 0, 100); 0 when total is 0. `src/app/(main)/(sales)/sale_details.tsx:157-159`
- SALE-70: Installment value = round(total / installments, 2); "-" when installments is 0. `src/app/(main)/(sales)/sale_details.tsx:149-151,366-368`
- SALE-71: Pending installments = round(installments_count − paid installments, 2), shown "p/N". `src/lib/queries/sales.ts:402`, `src/app/(main)/(sales)/sale_details.tsx:356-361`
- SALE-72: Interest shown rounded to one decimal with "%". `src/app/(main)/(sales)/sale_details.tsx:374`
- SALE-73: Last payment date = most recent payment_date among payments, else "-". `src/app/(main)/(sales)/sale_details.tsx:160-169`
- SALE-74: late_days = |diff| when diff < 0 else 0. `src/lib/queries/sales.ts:400`
- SALE-75: Max allowed payment = (total − paid) + amount already paid in the current cash; allowed installment count = ceil(max allowed / installment amount). `src/lib/queries/sales.ts:295-316,404-405`
- SALE-76: When no local installments exist, details fetch the credit from the server (8 s timeout) and show its payments/missed payments/semaphore as read-only (`is_remote`); on failure fall back to the stored diff if finished, else no semaphore. `src/lib/queries/sales.ts:347-394`, `src/services/sales.ts:38-42`
- SALE-77: History merges payments and missed payments sorted newest-first by payment_date / created_at. `src/app/(main)/(sales)/sale_details.tsx:225-229`
- SALE-78: When initial_paid_amount > 0, a synthetic "Pago inicial" entry dated at credit creation is added to the history. `src/app/(main)/(sales)/sale_details.tsx:181-192`, `src/screens/sales/HistoryCard/index.tsx:62`
- SALE-79: For each payment (chronological), pending balance after it = max(0, total − cumulative paid); remaining installments = max(0, round(N − Σ round(amount / (total/N), 2), 2)). `src/app/(main)/(sales)/sale_details.tsx:205-223`
- SALE-80: A missed-payment row is expandable only when it has a reason name or comments. `src/app/(main)/(sales)/sale_details.tsx:57,73-101`
- SALE-81: "Editar crédito" visible only when paid_amount = 0, no payments, and the credit has no presale_id. `src/app/(main)/(sales)/sale_details.tsx:172-175,440-451`
- SALE-82: "Renovar crédito" visible only when is_active = 0; it opens create_sale for the same customer. `src/app/(main)/(sales)/sale_details.tsx:452-463`
- SALE-83: "Pagar crédito" always visible; opens `/(main)/(collection)/pay` with saleId and returnTo = this details route. `src/app/(main)/(sales)/sale_details.tsx:427-439`
- SALE-84: Customer card "Edit" disabled unless unit.can_edit_customer = 1; card label shows "ID crédito" with sale consecutive when present, else customer ID (consecutive or first 8 chars of id). `src/components/CardUser/index.tsx:72-97`

### Edit
- SALE-85: Edit screen redirects (replace) to details if the credit has paid_amount > 0 or any payment. `src/app/(main)/(sales)/edit_sale.tsx:161-168`
- SALE-86: Form prefilled with amount, interest, frequency, installments (default 1), comments, payment day. `src/app/(main)/(sales)/edit_sale.tsx:171-180`
- SALE-87: Edit truncates installments to an integer before saving. `src/app/(main)/(sales)/edit_sale.tsx:213`
- SALE-88: Update rejected with "No se puede modificar un crédito con pagos registrados." when paid_amount > 0 (checked before and again inside the transaction, the latter with "…se registró un pago durante la edición."). `src/lib/queries/sales.ts:789-791,805-815`
- SALE-89: Update rejected with "No se puede modificar el monto de un crédito de otra caja." when amount changes and the credit's cash ≠ open cash. `src/lib/queries/sales.ts:794-796`
- SALE-90: Update runs the same validation as create (SALE-46). `src/lib/queries/sales.ts:798`
- SALE-91: Updated fields: amount, frequency, installments, interest, total = amount × (1 + interest/100), comments (empty keeps previous), updated_at. Empty/zero inputs keep previous values. `src/lib/queries/sales.ts:817-837`
- SALE-92: When amount changes, the credit's cash movement amount is updated to the new amount. `src/lib/queries/sales.ts:842-849`
- SALE-93: Installments are deleted and regenerated from the original created_at with the new frequency/count/payment day. `src/lib/queries/sales.ts:851-861`
- SALE-94: Existing photos can be removed only if created at/after the open cash's opened_at; removals and new photos are applied after the transaction. `src/app/(main)/(sales)/edit_sale.tsx:63-68`, `src/lib/queries/sales.ts:872-874`
- SALE-95: After save, the sale query is refetched before replacing to details; on error a toast shows and the user stays. `src/app/(main)/(sales)/edit_sale.tsx:232-245`
- SALE-96: After update, "sales_to_collect", "sales" and ["sales", id] queries are invalidated. `src/hooks/useSales.ts:146-160`

### Sale state transitions (caused by payments, documented here for status semantics)
- SALE-97: A payment sets paid_amount += amount; if paid_amount ≥ total → finished_at = now, is_active = 0, status "completed"; else is_active 1, status "in_progress". `src/lib/queries/sales.ts:1027-1041`
- SALE-98: Deleting/replacing a payment reverts paid_amount (min 0), clears finished_at, is_active 1, status "in_progress", and deletes its cash movement and files. `src/lib/queries/sales.ts:1638-1696`
- SALE-99: A finished credit is payment-locked: "renewed" if the customer has a newer credit (by created_at), else "pending_application" if the customer has a pending pre-sale; unfinished credits are never locked. `src/lib/queries/sales.ts:481-514`

## 6. Data
- PowerSync tables read: `sales`, `customers` (relation), `sale_installments`, `sale_payments`, `sale_unpayments` (+ `unpayment_reasons`), `sale_files` (+ local-only `attachments`), `unit_cash` (open cash = closed_at null, latest opened_at), `unit_cash_movements`, `units`, `presales` (lock reason, renewal), `payment_approvals`.
- Written: `sales` (insert/update), `sale_installments` (insert; delete+insert on edit), `unit_cash_movements` (insert on create; amount update on edit), `sale_files` (insert/delete), `attachments` (queue), `geo_events` (insert-only).
- Upload: PowerSync CRUD batch POST `${EXPO_PUBLIC_API_URL}/powersync/upload-data` body `{ batch: [{ op, table, id, data }] }`, header `X-PowerSync-Token`. Token from `/powersync/token`.
- REST: `GET /sales/mobile/get-sale?id=<id>` (timeout 8 s, header `X-Device-Token`, `Accept-Language`) → `{ id, stored_semaphore_days, semaphore, semaphore_days, installments[{index, expected_date}], payments[{id, sale_id, movement_id, amount, payment_date, payment_method, cash_id}], unpayments[{id, sale_id, reason_id, comments, cash_id, latitude, longitude, created_at, reason{id,name}}] }`.
- Query keys: `["sales","list"]`, `["sales", id]`, `["customer_has_active_sale", customerId]`, `["unit"]`, `["sales_to_collect"]` (invalidated), `["presales"]` (invalidated by pre-sale create).
- AsyncStorage: `@data_unit` (JSON; `advisor_id` → seller_id / uploaded_by / geo advisor), `@auth_token` (device token header).
- Enums: frequency `daily|weekly|biweekly|monthly`; sale status `in_progress|completed`; card status `active|active_with_payment|paid_off|void`; semaphore `advanced|on_time|near_late|late`; movement type `outcome`/category `sale`; scopes `today|finished`; payment filter `with_payment|without_payment`; lock `renewed|pending_application`.
- Limits: max amount 999,999,999; unit `sales_limit`; gallery pick ≤5, camera ≤3 per pick, quality 0.7.

## 7. Offline / connectivity behavior
- Listing, creating, editing and details are fully local; they work offline and upload via PowerSync when connected.
- Consecutive numbers are assigned server-side; offline-created credits show no loan ID until synced.
- Details may call the server only when local installments are missing (evicted finished credits); offline falls back to the stored diff and local payment history (possibly empty).
- Rejected uploads: the connector logs `result.error` and still completes the transaction (local change is not rolled back nor surfaced).
- Cash balance is derived from movements, so concurrent offline writes merge.

## 8. Native / Expo touchpoints
- expo-router stack navigation and params; `useFocusEffect` refresh.
- expo-image-picker (gallery/camera with permissions) via ImageUploader; attachment queue file storage.
- Location (geolocation feature) and identity verification gate before writes.
- @gorhom/bottom-sheet for selects; KeyboardAvoidingView.
- Push notifications route into sale details.

## 9. Open questions
- Is a credit created from a pre-sale (presale_id) editable server-side? The app only hides the button.
- Should payment_start_date be selectable? Field exists in schema/payload but the UI never sets it.
- Should daily installments skip non-working days (`units.work_days`) or holidays? Currently every calendar day.
- Is `units.allow_sale_renewal` meant to gate renewals? It is never read.
- Should direct sales be blocked when the customer has a pending pre-sale (pre-sale create checks it, sale create does not)?
- Should the disbursement be checked against the cash balance? No check exists.
- What should the card "Pay" button do for "active_with_payment" credits (currently hidden)?
- Which timezone defines "creation date + 1" for installments: device or unit timezone (unit has `timezone`)?
- Is "void" (is_active 0 without finished_at) produced only by the server, and should void credits offer "Renovar"?
