# Cash session (Caja)

## 1. Purpose
The collector works inside one cash session ("caja") per day: it is opened (server-side) at access time, all money operations are attached to it, its balance is derived from its movements, and it is closed (server-side) from a summary screen once visits and pending reviews are complete.

## 2. Legacy files
- `src/app/(main)/(more)/close_cash.tsx` — close-cash summary and close flow
- `src/contexts/CashContext.tsx` — watches the latest cash row; gates the tabs
- `src/hooks/useCash.ts` — `useCurrentCashOffline`, `useCurrentCash`, `useOpenCash`, `useCloseCash`, `useResumeCash`, `useCurrentExpense`
- `src/services/cash.ts` — open/close/get-current HTTP calls
- `src/lib/queries/cash.ts` — `getCurrentCashOffline`, `computeOpenCashAmount`, `getCashResumeData`, `getCurrentExpense` (+ movement functions, see `operations.md`)
- `src/app/(main)/index.tsx` — access screen: device password, cash check, open-cash modal (shared with the access/pairing spec)
- `src/app/(main)/(tabs)/_layout.tsx` — redirect when cash closed; deferred notification routes
- `src/app/(main)/_layout.tsx` — mounts `CashProvider`
- `src/app/(main)/(tabs)/home.tsx:66-140` — home cash card and "Cerrar caja" button
- `src/constants/settings.tsx:24-28` — More menu "Cerrar caja"
- `src/hooks/useRefreshOnFocus.ts`
- `src/lib/powersync/system.ts` (`powerSyncDb.getNextCrudTransaction`), `src/lib/powersync/connector.ts` (upload), `src/lib/powersync/schema.ts` (`unit_cash`, `cash_snapshots`)
- `src/lib/queries/units.ts` — `getUnit` (timezone default, `auto_open_cash`)
- `src/utils/functions.ts` — `sqliteDate`, `formatterCurrency`, `formatterDateTime`
- `src/components/Modal`, `Loader`, `Toast`, `Spinner`
- `src/locales/*/cash.json` (`close.*`), `src/locales/*/home.json` (`access.*`)

## 3. Screens

### 3.1 Access screen (cash part) — `/(main)` index
- After a correct device password: checks the cash; if open → home; if closed and the unit auto-opens cash → modal "open cash?" with one action; otherwise modal "no cash" with Close.
- Shows unit number, cash number, loan limit and daily expense limit.
- Error: toast "cash check failed", toast with API message on open failure.

### 3.2 Close cash — `/(main)/(more)/close_cash`
- Shows: back header "Cerrar caja"; current cash (derived balance) with "Caja inicial X" and current date-time; "Registro": Ingresos, Gastos, Créditos nuevos "count - (amount)", Retiros; "Recaudo": Efectivo, Trans. elect., Extra, Total; collection progress bar with %; visited clients bar "actual/expected"; cards "Solicitudes de crédito por aprobar" and "Pre-egresos por aprobar"; buttons "Cerrar caja" and "Cancelar".
- Modals: sync progress ("Sincronizando datos", elapsed seconds, cannot be dismissed); confirmation ("¿Seguro que quieres cerrar la caja? Caja actual: X" with Cancelar / Confirmar cierre).
- Loading: spinner. Error: if the summary fails (no open cash / no snapshot) all values show 0. Pull-to-refresh and refresh on re-focus.

### 3.3 Tabs gate
- When the latest cash row is closed, every tab redirects to `/(main)` (access screen).

## 4. Flows

### 4.1 Open cash (start of day)
1. App opens `/(main)` → user enters device password.
2. Unit and cash are refetched (server if online, local otherwise).
3. Cash open → `replace("/(main)/(tabs)/home")`.
4. Cash closed + `auto_open_cash` → modal → "open" → `POST /cash/mobile/open-cash {unit_id}` → home. The new cash row and its snapshot arrive by sync.
5. Cash closed + no auto-open → informational modal; user cannot proceed.

### 4.2 Close cash (end of day)
1. Home "Cerrar caja" or More → "Cerrar caja" → push `/(main)/(more)/close_cash` (More passes unused `returnTo`).
2. Tap "Cerrar caja" → client checks visits complete and no pending reviews; else error toast listing reasons.
3. If local writes are pending upload: offline → toast "No hay conexión…"; online → sync modal, poll up to 20 s; timeout → toast "Aún hay información pendiente…".
4. Confirmation modal → "Confirmar cierre" → `POST /cash/mobile/close-cash` → success toast, `replace("/(main)")`, query cache cleared. Closed cash syncs down → tabs gate redirects.

## 5. Spec items

### Current cash & balance
- **CASH-01** The current cash is the most recently opened `unit_cash` row with no `closed_at`; none → no open cash. `src/lib/queries/cash.ts:23-28`
- **CASH-02** Open-cash balance = initial_amount + Σ movement amounts, where movements of direction `outcome` count negative and any other direction positive; the stored final_amount is ignored while open and never written by the client. `src/lib/queries/cash.ts:29-57`
- **CASH-03** Offline cash state = `{cash, is_open: true}` when a current cash exists, `{cash: null, is_open: false}` otherwise, `null` on error. `src/hooks/useCash.ts:23-36`
- **CASH-04** Online cash state comes from `GET /cash/mobile/get-current-cash` when the device is connected and the internet reachable; otherwise the offline state; on request error 401 → `{cash:null, is_open:false, unauthorized:true}`; other errors fall back to the offline state. `src/hooks/useCash.ts:38-68`

### Opening
- **CASH-05** After a correct device password, if the refetched cash check is missing or has status `error` → toast "cash check failed"; if open → go home. `src/app/(main)/index.tsx:66-82`
- **CASH-06** Cash closed: unit `auto_open_cash` true → open-cash modal; false → "no cash" modal (no way forward). `src/app/(main)/index.tsx:84-85,210-231`
- **CASH-07** Opening posts `{unit_id}` to `/cash/mobile/open-cash`; success → home; failure → toast with API `msg` or "open cash error". `src/app/(main)/index.tsx:88-94`, `src/services/cash.ts:12-14`
- **CASH-08** An unauthorized cash check resets pairing and navigates to `/(pair)`. `src/app/(main)/index.tsx:122-128`

### Gate (what is blocked when closed)
- **CASH-09** The tabs gate watches the latest `unit_cash` row (ordered by id desc): open when it exists and has no `closed_at`; closed otherwise; assumed open until the first result. `src/contexts/CashContext.tsx:9-25`
- **CASH-10** When the gate is closed, the tabs layout redirects to `/(main)`. `src/app/(main)/(tabs)/_layout.tsx:34-36`
- **CASH-11** Pending notification routes are consumed only while the gate is open. `src/app/(main)/(tabs)/_layout.tsx:23-32`
- **CASH-12** Creating a cash movement without an open cash fails with "No hay caja abierta". `src/lib/queries/cash.ts:81-83`
- **CASH-13** Creating an expense request without an open cash fails. `src/lib/queries/cash.ts:155-157`
- **CASH-14** Updating or deleting a movement without an open cash fails; a movement of another cash can't be edited/deleted. `src/lib/queries/cash.ts:216-219,234-236,257-260,269-271`
- **CASH-15** Listing movements / expense requests without an open cash fails. `src/lib/queries/cash.ts:280-282,330-332`
- **CASH-16** Registering a payment or missed payment without an open cash fails. `src/lib/queries/sales.ts:906-910,1436-1440`
- **CASH-17** Listing the collection route / unscheduled sales without an open cash fails. `src/lib/queries/sales.ts:1325-1328,1380-1383`
- **CASH-18** Expense counters return 0/0 when no cash is open. `src/lib/queries/cash.ts:557-578`

### Summary (close screen data)
- **CASH-19** The summary requires an open cash and its snapshot; otherwise it fails ("snapshot not found") and the screen shows zeros. `src/lib/queries/cash.ts:392-404`, `src/hooks/useCash.ts:228-237`
- **CASH-20** New loans = count and Σ `amount` of sales whose `cash_id` = current cash. `src/lib/queries/cash.ts:407-415`
- **CASH-21** Income / expense / withdrawal totals = Σ current-cash movement amounts grouped by their movement type's category (payments and sale disbursements, which have no movement type, are excluded). `src/lib/queries/cash.ts:418-436`
- **CASH-22** Expected collection amount = snapshot `expected_collection_amount` (server-computed at open), 0 if absent. `src/lib/queries/cash.ts:447-451`
- **CASH-23** Expected visits = number of sale ids in the snapshot. `src/lib/queries/cash.ts:445,453`
- **CASH-24** Collected cash / electronic = Σ amounts of current-cash payments by method `cash` / `electronic`; other methods are ignored; total = cash + electronic. `src/lib/queries/cash.ts:456-499,511`
- **CASH-25** Extra = Σ current-cash payments for sales not in the snapshot. `src/lib/queries/cash.ts:488-491,512`
- **CASH-26** Actual visits = number of distinct snapshot sales with a current-cash payment or a missed payment created at/after `opened_at`. `src/lib/queries/cash.ts:466-509`
- **CASH-27** Collected % = collected total / expected amount × 100; 0 when expected is 0 (may exceed 100). `src/lib/queries/cash.ts:513-514`
- **CASH-28** Pending reviews = count of `pre_movements` with status pending and count of `presales` with status pending (all rows in the local DB, not scoped to the cash). `src/lib/queries/cash.ts:516-518`
- **CASH-29** Current cash shown = derived open balance (CASH-02); initial = initial_amount. `src/lib/queries/cash.ts:520-523`

### Close screen
- **CASH-30** Visits bar = min(100, actual/expected × 100), 0 when expected is 0; collection bar width capped at 100 %, label = rounded %. `src/app/(main)/(more)/close_cash.tsx:232-235,317-329`
- **CASH-31** Close is blocked when actual visits < expected visits, pending expense requests > 0, or pending loan applications > 0; an error toast lists a title plus one line per reason. `src/app/(main)/(more)/close_cash.tsx:146-169`
- **CASH-32** If a local upload transaction is pending and the device is offline / internet unreachable → toast "No hay conexión a internet…" and stop; a failing network check is ignored. `src/app/(main)/(more)/close_cash.tsx:171-189`
- **CASH-33** If pending and online: show the sync modal and poll every 500 ms for up to 20 s with "Sincronizando información... (N s)"; when clear show "Sincronización completa" for 1 s then continue; on timeout hide modal and toast "Aún hay información pendiente…". `src/app/(main)/(more)/close_cash.tsx:118-144,191-207`
- **CASH-34** A failure while checking pending transactions is treated as "nothing pending". `src/app/(main)/(more)/close_cash.tsx:108-116`
- **CASH-35** After checks, a confirmation modal shows the current cash amount; Cancel closes it. `src/app/(main)/(more)/close_cash.tsx:209-210,358-377`
- **CASH-36** Confirm posts to `/cash/mobile/close-cash` (no body); success → toast "Caja cerrada correctamente", `replace("/(main)")`, clear all cached queries; failure → toast with API `msg` or "Error al cerrar la caja". `src/app/(main)/(more)/close_cash.tsx:215-225`, `src/services/cash.ts:4-6`
- **CASH-37** The summary refreshes on re-focus (not on first focus) and on pull-to-refresh. `src/app/(main)/(more)/close_cash.tsx:97-105`, `src/hooks/useRefreshOnFocus.ts`
- **CASH-38** Opening, closing and every movement change refresh `cash`, `cash_offline` and `resume_cash` queries (close also movements and pre-movements). `src/hooks/useCash.ts:71-126`

### Day boundaries / time
- **CASH-39** A "day" is the cash session, not a calendar day: scoping is by `cash_id` (movements, payments, sales) or by `created_at ≥ opened_at` (missed payments); `business_date` is synced but unused on the device. `src/lib/queries/cash.ts:407-472`, `src/lib/powersync/schema.ts:178-187`
- **CASH-40** All timestamps written by the device are ISO-8601 UTC (`toISOString`). `src/utils/functions.ts:102-104`
- **CASH-41** Unit timezone defaults to `America/Bogota` when missing (not used by cash logic). `src/lib/queries/units.ts:30`

## 6. Data
- PowerSync read: `unit_cash` (`opened_at`, `closed_at`, `initial_amount`, `final_amount`, `business_date`), `cash_snapshots` (`expected_sales_to_collect` JSON string array, `expected_collection_amount`), `unit_cash_movements`, `movement_types`, `sales`, `sale_payments`, `sale_unpayments`, `pre_movements`, `presales`, `units`, `devices` (access password).
- PowerSync write: none for open/close (server-side); the cash row is never mutated by the client.
- API:
  - `GET /cash/mobile/get-current-cash` → `{cash, is_open, ...}`
  - `POST /cash/mobile/open-cash` body `{unit_id: string}`
  - `POST /cash/mobile/close-cash` (no body)
  - Errors carry translated `msg` (Accept-Language).
- Query keys: `["cash"]`, `["cash_offline"]`, `["resume_cash"]`, `["current_expense"]`, `["cash_movements", …]`, `["pre_movements", …]`.
- AsyncStorage: none directly (movement creation reads `@data_unit`).

## 7. Offline / connectivity behavior
- Balance, summary and gating are computed locally and work offline.
- Opening and closing require the server. Close explicitly requires connectivity only when local writes are pending; with nothing pending and no connection the API call fails with a generic/API error.
- The close flow waits (max 20 s) for the PowerSync upload queue to drain so the server closes with all data; the server's response to uploads is not checked for per-row rejections (`src/lib/powersync/connector.ts:96-107`).
- Cash check online/offline uses expo-network `isConnected && isInternetReachable`.

## 8. Native / Expo touchpoints
- expo-network (connectivity), PowerSync watch queries and CRUD queue, React Navigation focus events.

## 9. Open questions
- Should pending loan applications / expense requests from previous cashes block closing (counts are not scoped)?
- Can a scheduled sale that becomes locked (renewed / pending application) deadlock closing, since it can be neither paid nor marked unpaid?
- Should cash close at a business-date boundary (midnight in unit timezone) or stay open indefinitely as today?
- Should the gate use the same "current cash" rule as the data layer (closed_at null, latest opened_at) instead of "latest id"?
- Should closing be possible offline (queued) or always online?
- Should the client verify the server's computed final amount before confirming close?
