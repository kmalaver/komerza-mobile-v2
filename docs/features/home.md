# Home

## 1. Purpose
Covers the access screen, which shows unit and cash context before unlocking and lets the user open the day's cash if needed, and the Home tab, which summarizes today's cash and collections, offers shortcuts to the main operations and lists recent activity for the open cash. It also covers the shared customer card used in loan application details.

## 2. Legacy files
- src/app/(main)/index.tsx (access screen: info card, cash gate, open-cash modal)
- src/app/(main)/(tabs)/home.tsx
- src/components/RecentActivityList/index.tsx
- src/components/ActionCard/index.tsx, src/components/ActionCard/styled.ts
- src/components/CardUser/index.tsx, src/components/CardUser/styled.ts (used by src/app/(main)/(sales)/presale_details.tsx)
- src/components/Header/index.tsx
- src/hooks/useCash.ts (`useCurrentCash`, `useCurrentCashOffline`, `useResumeCash`, `useOpenCash`)
- src/hooks/useUnits.ts, src/hooks/useAdvisor.ts, src/hooks/useSales.ts (`useRecentActivity`), src/hooks/useRefreshOnFocus.ts
- src/lib/queries/units.ts (`getUnit`), src/lib/queries/cash.ts (`getCurrentCashOffline`, `computeOpenCashAmount`, `getCashResumeData`), src/lib/queries/sales.ts (`listRecentActivity`), src/lib/queries/advisor.ts
- src/services/cash.ts
- src/contexts/CashContext.tsx
- src/i18n/labels.ts (`movementCategoryLabel`)
- src/utils/functions.ts (`formatterCurrency`, `formatterLongDate`, `formatterDateTime`, `capitalize`, `formatCustomerName`)
- src/types/sales.d.ts (`IRecentActivity`)
- src/locales/{es,en,pt-BR}/home.json, common.json (`movementCategory`), collection.json (`card.*`)

## 3. Screens
### Access screen (`/(main)` index)
- Shows: logo, wordmark, tagline, then a card containing:
  - "Bienvenido" with today's date (long format with year, app locale).
  - Labels and values: "Unidad" = unit number (uppercased, "-" if missing); "N° caja" = the current cash number from the cash check; "Límite de créditos" = unit sales limit (money); "Límite de gastos" = unit daily spending amount limit (money).
  - The password field and "Ingresar" (auth-pin.md).
  - An "O" divider, then "PIN del dispositivo" with the first 8 characters of the PIN.
- Footer: "Versión {version}".
- Pull-to-refresh refetches the unit and the cash.
- Loading: a spinner while the unit or the cash check loads for the first time.
- Modals:
  - "Lo sentimos" / "Aún no tienes una caja activa. Contacta al administrador." [Cerrar].
  - "Abrir caja" / "¿Deseas abrir la caja?" [Abrir].
- Error toasts: cash check failed, open cash failed (API `msg` or generic).

### Home tab (`/(main)/(tabs)/home`)
- Header: logo, bell, avatar.
- Rows: "ID unidad" = unit number, "Unidad" = unit name (a row hides its value when empty).
- Cash card: "Caja actual" = derived balance of the open cash; "Caja inicial" = initial amount; "Recaudo pretendido" = expected collection amount; "Recaudo actual" = collected total (cash + electronic). A "Cerrar caja" button with an arrow.
- "Operaciones principales": three action cards (Nuevo cliente, Cliente registrado, Recaudo).
- "Actividad reciente": up to 5 items, or "Sin actividad reciente".
- Loading: a spinner until the unit, the local cash and the advisor have loaded.
- Errors: none surfaced. Missing data renders as `$ 0`.
- Pull-to-refresh: refetches cash, summary and activity, with a spinner shown for a fixed 2 s.

### Customer card (component, shown in loan application details)
- Top: "ID crédito" (when a loan consecutive is given) or "ID cliente", with the value = loan consecutive, else customer consecutive, else the first 8 characters of the customer ID. Then the date/time (the given date, else the customer's created date, else "-").
- Info: "Nombre" = formatted customer name (alias in parentheses first), "Documento" = document number, "-" when missing.
- Bottom: an "Editar" button (disabled without permission) and a share icon.
- Tapping the card opens the customer details.

## 4. Flows
### F1 Cash gate after a correct password (access screen)
1. Refetch the unit (local) and the current cash.
2. Current cash resolution: if the network is connected and the internet is reachable, call `GET /cash/mobile/get-current-cash` and use the response body. Otherwise, or if the call fails with a non-401 error, fall back to the local open cash: `{cash, is_open: true}` if found, else `{cash: null, is_open: false}`. A 401 gives `{unauthorized: true}`, which leads to unpair (pairing.md).
3. If the result is empty or `status === 'error'`, show the toast "No se pudo verificar el estado de la caja…" and stay.
4. If `is_open`, `router.replace('/(main)/(tabs)/home')`.
5. If not open and the unit has `auto_open_cash` falsy, show the "Lo sentimos" modal (no cash) and stay.
6. If not open and `auto_open_cash` is truthy, show the "Abrir caja" modal. Tapping "Abrir" sends `POST /cash/mobile/open-cash {unit_id}`. On success, the cash queries are invalidated and the screen calls `router.replace('/(main)/(tabs)/home')`. On error, a toast shows.
7. The tabs only render when the local `unit_cash` shows an open cash. Otherwise they bounce back to the access screen (app-shell SHELL-24).

### F2 Home actions
- "Cerrar caja" → push `/(main)/(more)/close_cash` (no params).
- "Nuevo cliente" → push `/(main)/(sales)/new_client`.
- "Cliente registrado" → push `/(main)/(sales)/registered_client`.
- "Recaudo" → push `/(main)/(tabs)/collections`.
- Bell → push `/(main)/(more)/notifications`.

### F3 Customer card actions
- Tapping the card → push `/(main)/(sales)/customer_details` with `{customerId}`.
- "Editar" with unit `can_edit_customer === 1` → push `/(main)/(sales)/edit_customer` with `{customerId}`. Without it, the button is disabled.
- Share icon → no action.

## 5. Spec items
- HOME-01: The access screen shows today's date in the long format including the year, in the app language. (src/app/(main)/index.tsx:147)
- HOME-02: The access screen shows the unit number uppercased, or "-" when missing. (src/app/(main)/index.tsx:162; src/utils/functions.ts:96-98)
- HOME-03: The access screen shows the unit's sales limit and daily spending amount limit formatted as money, with 0 when missing. (src/app/(main)/index.tsx:176-177)
- HOME-04: The access screen shows the cash number from the current-cash result, and nothing when there is no cash. (src/app/(main)/index.tsx:163)
- HOME-05: When online (connected and internet reachable), the current cash comes from `GET /cash/mobile/get-current-cash`. (src/hooks/useCash.ts:44-49; src/services/cash.ts:8-10)
- HOME-06: When offline, or when the server call fails with anything but 401, the current cash comes from the local open cash: `{cash, is_open:true}` or `{cash:null, is_open:false}`. (src/hooks/useCash.ts:50-64)
- HOME-07: A cash-check result that is empty or has `status === 'error'` shows the toast "cash check failed" and does not navigate. (src/app/(main)/index.tsx:74-77)
- HOME-08: An open cash (`is_open` true) after a correct password replaces the route with the Home tab. (src/app/(main)/index.tsx:79-82)
- HOME-09: No open cash and unit `auto_open_cash` falsy shows the "no active cash, contact the administrator" modal, whose only action closes it. (src/app/(main)/index.tsx:84, 210-220)
- HOME-10: No open cash and unit `auto_open_cash` truthy shows the "Abrir caja?" modal with the action "Abrir". (src/app/(main)/index.tsx:84-85, 221-231)
- HOME-11: "Abrir" sends `POST /cash/mobile/open-cash` with `{unit_id: <unit id>}`. On success it invalidates `cash`, `cash_offline` and `resume_cash` and replaces the route with Home. (src/app/(main)/index.tsx:88-92; src/hooks/useCash.ts:115-126; src/services/cash.ts:12-14)
- HOME-12: When open cash fails, the toast shows the API `msg` or "No se pudo abrir la caja. Intenta nuevamente.". (src/app/(main)/index.tsx:93)
- HOME-13: Pull-to-refresh on the access screen refetches the unit and the current cash. (src/app/(main)/index.tsx:96-103)
- HOME-14: The access screen shows a full-screen spinner while the unit or the current cash is loading for the first time. (src/app/(main)/index.tsx:116-130)
- HOME-15: When the unit row is missing locally, the unit query fails with "Unidad no encontrada.". (src/lib/queries/units.ts:9-11)
- HOME-16: The unit's `work_days` and `payment_frequencies_config` are parsed from JSON (an invalid frequency config becomes undefined), the timezone defaults to `America/Bogota` and the decimal precision is 0. (src/lib/queries/units.ts:16-31)
- HOME-17: Home shows a spinner until the unit, the local current cash and the advisor queries have loaded. (src/app/(main)/(tabs)/home.tsx:96-104)
- HOME-18: Home shows "ID unidad" = unit number and "Unidad" = unit name. A row with an empty value shows its label only. (src/app/(main)/(tabs)/home.tsx:39-52, 120-121)
- HOME-19: The local current cash is the most recently opened `unit_cash` row with a null `closed_at`. (src/lib/queries/cash.ts:24-28)
- HOME-20: "Caja actual" = initial_amount + Σ(movement amount, negated when movement type = `outcome`) over all movements of the open cash. The stored final_amount is ignored while the cash is open. (src/lib/queries/cash.ts:35, 44-57; src/app/(main)/(tabs)/home.tsx:126)
- HOME-21: "Caja inicial" = the open cash's initial_amount, with 0 when there is no cash. (src/app/(main)/(tabs)/home.tsx:130)
- HOME-22: "Recaudo pretendido" = the cash snapshot's `expected_collection_amount` (0 when null). (src/lib/queries/cash.ts:451; src/app/(main)/(tabs)/home.tsx:134)
- HOME-23: "Recaudo actual" = the sum of payment amounts whose movement belongs to the open cash, with payment method `cash` or `electronic`. Other methods are excluded. (src/lib/queries/cash.ts:456-499, 511; src/app/(main)/(tabs)/home.tsx:138)
- HOME-24: When there is no open cash or no snapshot for the cash, the summary is unavailable and both collection figures show `$ 0`, with no error shown. (src/lib/queries/cash.ts:393-404; src/hooks/useCash.ts:228-236)
- HOME-25: "Cerrar caja" on Home pushes the close-cash screen with no `returnTo` param. (src/app/(main)/(tabs)/home.tsx:140)
- HOME-26: The three action cards navigate to new_client, registered_client and the collections tab respectively. (src/app/(main)/(tabs)/home.tsx:74-84, 144-146)
- HOME-27: An action card label renders each space as a line break, centered. (src/components/ActionCard/index.tsx:24)
- HOME-28: Cash, summary and recent activity refetch each time Home regains focus, except the first focus. (src/app/(main)/(tabs)/home.tsx:70-72; src/hooks/useRefreshOnFocus.ts:4-16)
- HOME-29: Pull-to-refresh on Home refetches cash, summary and activity, and the indicator spins for 2 s. (src/app/(main)/(tabs)/home.tsx:86-94)
- HOME-30: Recent activity is empty when there is no local open cash. (src/lib/queries/sales.ts:1514-1515)
- HOME-31: Recent activity merges up to 5 of each source for the open cash: sales (cash_id match, amount = total_amount), payments (movement in the cash, amount = payment amount, time = payment_date), unpayments (created at or after the cash opened, amount 0), and movements of category expense, withdrawal or income (cash_id match, description = movement type name). (src/lib/queries/sales.ts:1517-1626)
- HOME-32: The merged activity is sorted by timestamp descending and cut to 5 items. (src/lib/queries/sales.ts:1629-1635; src/hooks/useSales.ts:162-167)
- HOME-33: Each activity item shows an icon and color by type: sale (finance, quaternary), payment (money, success), unpayment (money-off, error), expense and withdrawal (down arrow, info), income (up arrow, success). (src/components/RecentActivityList/index.tsx:20-48)
- HOME-34: The activity item title is the formatted customer name if a customer exists, else the movement description, else the type label. The subtitle is always the localized type label. (src/components/RecentActivityList/index.tsx:70, 77-80; src/i18n/labels.ts:25)
- HOME-35: The activity item amount shows only when greater than 0, formatted as money. The timestamp shows as 2-digit day/month/year and hour:minute. (src/components/RecentActivityList/index.tsx:83-90; src/utils/functions.ts:75-84)
- HOME-36: An empty activity list shows "Sin actividad reciente". (src/components/RecentActivityList/index.tsx:58-64)
- HOME-37: Customer name formatting is `(alias) first last` when an alias exists, otherwise `first last`, otherwise "-". (src/utils/functions.ts:223-230)
- HOME-38: The customer card ID label is "ID crédito" when a loan consecutive is provided, else "ID cliente". The value is the loan consecutive, else the customer consecutive, else the first 8 characters of the customer ID. (src/components/CardUser/index.tsx:93-97)
- HOME-39: The customer card date is the provided date, else the customer's created_at, formatted as date-time, else "-". (src/components/CardUser/index.tsx:73, 99)
- HOME-40: Tapping the customer card pushes customer_details with `{customerId}`. (src/components/CardUser/index.tsx:83-85)
- HOME-41: The customer card's "Editar" is enabled only when unit `can_edit_customer === 1` and then pushes edit_customer with `{customerId}`. Otherwise it is disabled. (src/components/CardUser/index.tsx:72, 75-81, 116-122)

## 6. Data
- Local tables read: `units`, `unit_cash`, `unit_cash_movements` (+ `movement_types`), `cash_snapshots` (`expected_collection_amount`, `expected_sales_to_collect`), `sales` (+ `customers`), `sale_payments`, `sale_unpayments`, `pre_movements` and `presales` (pending counts in the summary), `sales_advisors`, `devices`.
- Local writes: none.
- API:
  - `GET /cash/mobile/get-current-cash` → `{cash: {cash_number, …} | null, is_open: boolean, status?: 'error'}`. A 401 unpairs.
  - `POST /cash/mobile/open-cash` body `{unit_id: string}`. Error `{msg?}`.
- Query keys: `["unit"]`, `["cash"]` (server-first), `["cash_offline"]` (local), `["resume_cash"]`, `["recent_activity"]`, `["advisor"]`.
- AsyncStorage: none directly.

## 7. Offline / connectivity behavior
- Home is fully local. The access-screen cash check is server-first with a local fallback.
- Offline at login, a locally open cash allows entry. A locally closed cash shows the "no cash" or "open cash" modal, and opening a cash needs the network (the error toast shows offline).
- Home does not live-update from sync. It refreshes on focus or pull.
- Right after an online open-cash, entry depends on the new `unit_cash` row having synced down. Otherwise the tabs guard bounces the user back (race; see issues).

## 8. Native / Expo touchpoints
expo-network (connectivity check for the cash source), pull-to-refresh, keyboard avoiding on the access screen.

## 9. Open questions
- Should v2 make the cash gate local-only (relying on sync) to remove the server/local race? Or should the new cash row be written optimistically?
- Should Home react live to DB changes (watched queries)?
- Should recent activity items navigate to their detail screens?
- Should the access screen hide the unit and limits until the user is authenticated?
- What should "Recaudo actual" include: only cash and electronic, or other payment methods too?
- Is `status: 'error'` a real shape returned by `get-current-cash`?
- What should the customer card's share icon do (or should it be removed)?
