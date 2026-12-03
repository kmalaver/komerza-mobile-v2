# Status

What's built in v2 and what's still missing. Update it as work lands. Design differences per screen are in [DESIGN_GAPS.md](DESIGN_GAPS.md).

## Done

### Entry screens (2026-12-01)

Built from Figma "Komerza New" and the specs in [features/](features/README.md).

- **Shared layout** (`src/components/access-screen.tsx`): logo, centered column, footer. Used by every entry screen.
- **Pairing** (`/sync`):
  - Device PIN, "Validar vinculación" button, language selector, "Contáctanos" link, version.
  - Registration is automatic. The pairing check is manual only (button), so a local unpair doesn't re-pair right away.
- **Unlock** (`/unlock`):
  - Unit details card (open by default), 4-digit password checked offline against `devices.password`, device PIN, version, pull-to-refresh.
  - Dev builds only: an "unpair" link.
- **No open cash:** no separate screen. After the password, a dialog on the login:
  - "Lo sentimos" + "Entendido" (locks again).
  - "Abrir caja" when the unit can open its own cash, with progress until it syncs.
  - If the cash opens while the dialog is up, the app moves in on its own.
- **Lock overlay** (back from background): same login view, only over the app screens.
- **First download / opening the cash:** progress bar in the login layout.
- **Unpair** clears the token before wiping local data, so the screens don't flash.
- **Android navigation bar:**
  - Android's white contrast bar is turned off (`expo-navigation-bar`, `enforceContrast: false`).
  - Light buttons while the tabs show, so the bar matches the tab bar.

Supporting pieces:
- `unit` feature (repository and query over `units`).
- `lock.repository` with `verifyPassword`.
- `LanguageOptions` / `LanguageButton`.
- `FormInput` renders a password field when given `secureTextEntry`.
- `surface.page` color token.
- New `access` translations.
- Tests for each.

### Operations (2026-12-01)

Built from Figma page "Operaciones" and spec `operations.md`. Design decisions are in [DESIGN_GAPS.md](DESIGN_GAPS.md#operations).

- **Operations tab:** standard tab header (module name, notifications and profile buttons), Ingreso / Retiro / Gasto shortcuts, recent activity with search and category tabs.
- **New movement** (`/operations/new?category=`): description from the active movement types for the unit's country, amount, comments, up to 5 photos (library or camera, compressed), category total.
  - Expense limits (amount and count per cash) block saving; "Enviar a estudio" still creates an expense request.
  - "Movimiento sin imágenes" dialog before saving without photos.
- **Movement detail** (`/operations/[id]`): data and photos, Editar, Eliminar (with confirmation; deletes its file rows too).
- **Edit movement:** same form, type read-only (the API can't change it), photos removable.
- **Pending approvals** (`/approvals`, from Más): expense requests with status, search and a read-only detail sheet with the reject reason. Status arrives by sync.
- **Data:** `operations` feature over the local DB (Drizzle/PowerSync), the first repository that writes. UUIDv7 ids. Movement, file rows and upload queue entries go in one transaction.
- **Photos (general):** `FormPhotoInput` / `PhotoInput` (library or camera; `setFocus` opens it), `PhotoStrip` (tap a thumbnail for the full-screen `PhotoViewer`), `PhotoSchema` and `pickPhotos` in `src/shared/photos/`. Photos are compressed when picked: downsampled while decoding so the longest side is at most 1200 px, WebP at 0.5, one at a time; a photo that fails is skipped and reported.
- **Shared components:** `MainPageHeader` with `HeaderActions` (Home uses the same buttons next to its logo), `MovementCard`, `IconState`, `Shortcut`, `Tabs`, `DataText`, `ActionBar`, `Radio`, `EmptyState`, toasts (`showToast`).

Supporting pieces:
- `Unit.dailyExpenseCountLimit`.
- `movement_types.country_id` in the local schema and in the API's v2 sync stream.
- `appInfo.mediaUrl` per variant, for photos that only exist on the server.
- `LocalWriteError`: forms show a refused local write's reason.
- `expo-image-picker` and `expo-image-manipulator`, with permission texts in `app.json`.
- `operations` translations.
- Tests for each.

### Sales (2026-12-02)

Built from Figma page "Ventas" and specs `sales.md`, `pre-sales.md`, `geolocation.md`. Design decisions are in [DESIGN_GAPS.md](DESIGN_GAPS.md#sales).

- **Loans tab:** "Nuevo crédito" shortcut, search, filter chips (Creados hoy / Cancelados / Con pago / Sin pago, with counts), loan cards with status, terms, balance and semaphore; Editar and Pagar where allowed. The loans made or paid off in the open cash (SALE-01..14). Search, chips and counts are SQL conditions and the list loads 30 at a time (the search finds the matching clients in JS, accents included, then their loans by id).
- **Client picker** (`/sales/select-customer`): search the clients with no unfinished loan (CUST-40), "Ver información" (placeholder), "Registrar nuevo cliente".
- **New client** (`/customers/new`): two steps, personal info then an optional reference ("Paso 1 de 2"). Document types of the unit's country, translated by code. Refuses a document another client on the device has. Saved locally (client + reference in one transaction), then the new loan form opens for them (CUST-01..38, standard flow).
- **New loan** (`/sales/new?customerId=`): frequency (with its default interest and installments), amount, installments stepper, interest, live installment value and total, payment day with the first installment's date, comments, up to 5 photos, location chip. Direct-sale rules as in legacy (SALE-32..36): out of policy → only "Enviar a estudio", with the reasons. Active loan → blocked. "Crédito sin imágenes" dialog. Renewal opens the same screen; `is_renewal` is worked out on save.
- **Client detail** (`/customers/[id]`): tabs Detalles / Referencias / Historial (CUST-60..68). The history lists the client's loans on the device as loan cards that open the loan, with no Pagar / Editar. "Nuevo crédito" shows when the client has no active loan.
- **Edit client** (`/customers/[id]/edit`) and **references** (`/customers/[id]/references/new`, `.../[referenceId]`): add, edit and delete (with confirmation), all local (CUST-70..87). Editing needs the unit's `can_edit_customer`; without it the buttons are disabled and the screens show a message.
- **Send to review:** writes a `presales` row (status `pending`); the office's verdict and the loan it becomes come back by sync.
- **Loan detail** (`/sales/[id]`): client card, details (progress, terms, pending installments, semaphore, photos) and history (payments with what was left, missed payments with reason). Pagar / Editar / Renovar per SALE-81..83.
- **Edit loan** (`/sales/[id]/edit`): terms, comments, new photos; refused once it has payments; the amount only for loans of the open cash; the cash movement follows the amount.
- **Loan applications:** Pre ventas tab of Pendientes de aprobación and a read-only detail (`/presales/[id]`) with status, reject reason and "Ver crédito" once approved.
- **Data:** `sales` repository over the local DB. A loan, its cash movement (`sale`, outcome), files, uploads and location go in one transaction with UUIDv7 ids. `payment_start_date` is always sent (tomorrow in the unit's time zone). Installment dates and the semaphore are computed on the device with the server's rules (v2 doesn't sync `sale_installments`).
- **Geolocation** (`src/features/geolocation/`): org policy (`GET /geo/mobile/policy`, cached on the device per token, refreshed on start/foreground), explanation before the OS prompt, warm-up on focus, capture before the write, "required" blocking dialog, `geo_events` row in the operation's transaction, coordinates on the cash movement. Ready for payments and missed payments (`useOperationLocation("payment")`).
- **Shared components:** `SellCard` / `SellCardHeader`, `DataRow`, `ProgressBar`, `Chip`, `StepperInput` / `FormStepperInput`; `IconState` semaphore tones; expandable `MovementCard`; `Button flex`; `formatDateTime`.

Supporting pieces:
- `expo-location` 58.0.23 (native: needs a new dev build), foreground only, permission texts in `app.json`. 58.0.24 was published today and is blocked by the release-age guard.
- Photo file rows (`preparePhotos`, `insertPhotoFiles`, `fileRow`, `resolveFiles`) moved to `src/shared/uploads/photo-files.ts`; Operations uses them too.
- `normalizeSearch` in `src/shared/` (Operations uses it too).
- `sales`, `customers` and `geolocation` translations; new nav titles.
- `ActionBarSteps` (wizard progress in the bottom bar); `useDiscardGuard` takes `onBack` for wizards (back goes to the previous step).
- Tests: installment calendar (server cases), semaphore, eligibility, filters, history, schema, geolocation rules, query hooks, stepper and chip.

### Preferences and haptics (2026-12-01)

- **Preferencias** (`/settings/preferences`, was `/settings/language`): app language, plus a "Vibración" switch. Both are saved on the device and apply right away.
- **Haptics:** every haptic goes through `haptics` in `src/shared/haptics.ts`, which respects the switch (on by default). ESLint blocks importing `expo-haptics` anywhere else.
- Success, warning and error haptics on actions: open/close cash, pairing check, delete movement, photo problems, saving without photos. Forms and unlock already had them.

## Missing

### Needs a decision

- **Removing a loan's photos:** Figma has a delete icon and dialog on edit, but the v2 upload API only accepts inserts on `sale_files`. Saved photos are read-only for now. Needs a DELETE in `upload_v2_tables.go` if wanted.
- **`seller_id`:** the device sends the first `sales_advisors` row of the unit, as legacy did with its stored advisor id. The server could set it from the token instead (`setAdvisor`, as for cash movements).
- **Applications from older cashes:** `presales` only syncs for the last cash, so the "pending application" check can't see one sent in an earlier cash that's still pending.

- **Cancelling an expense request:** Figma has "Cancelar solicitud", but the API only accepts inserts on `pre_movements`. Needs an endpoint (or an allowed DELETE while pending).

- **Contact URL:** `CONTACT_URL` in `src/config/app-info.ts` is a placeholder (`https://komerza.co`).
- **Unpair:** the server keeps a device paired until the web app unlinks it, and there's no unpair endpoint. The dev unpair link only unpairs locally (tapping "Validar vinculación" pairs again). Do users get a manual unpair? It needs a backend endpoint.
- **Password vs PIN:** login says "Contraseña", settings says "PIN de seguridad". Pick one term.
- **Closing the cash yourself:** after "Cerrar caja", the user lands on the login with the "Lo sentimos" dialog. Should it lock instead, with no dialog (legacy behavior)?

### To do

- **Sales on a device.** Needs a new dev build (`expo-location` is native). Check: location permission (explanation, deny, settings), optional and required policies, airplane mode (loans and applications save offline and upload later), first-installment dates per frequency against the server's `sale_installments`, the semaphore against the web for a few loans.
- **Collections on a device.** Needs a new dev build. The tab, the pay screen and the missed-payment screen compile and pass lint and unit tests (logic only), the repository's SQL and writes are covered by `collections.repository.test.ts` (real SQLite in memory, `src/shared/testing/test-db.ts`), but **PowerSync itself, the server's rules and every screen are unverified on a device.** Check: the route against the cash's snapshot and `route_order`; the filters sheet and its counts; "No programados"; paging; pay by installments / other amount / total; replacing a payment and a missed payment; a paid-off loan reopening on replace; the location policies (permission denied, required mode, airplane mode); photos uploading under the payment movement; a locked loan; the approval code end to end (ask → approve on the web → the field fills → save marks it used).
- **Collections, open:** Figma's confirmation screens ("Pago exitoso" / error); a segmented control to replace the chips for type and method; "Pagar" on the loans card for "Con pago" loans that still owe (LI-065, kept as legacy); the "Con pago" status label (the glossary's English is "Paid today": check it reads right now that payments exist); push `payment_approval_review` into a loan.
- **Approval codes depend on the office:** the web must approve the request and set `code`; the device never makes one. If the web doesn't set `code` on approve, the field never fills.
- **Identity verification** before a loan or application (SALE-39, `identity-verification.md`): not built. `allow_as_presale` should force the application path.
- **Customers, verify-first:** the new client has no verify-first step (needs identity verification), and `identity_locked_fields` isn't honored when editing a client (nothing locks fields yet).
- **Push notifications into a loan** (`payment_approval_review`, `presale_review` with `sale_id` → `/sales/[id]`; otherwise `/presales/[id]`): wait for notifications.

- **Operations on a device.** Needs a new dev build: `expo-image-picker` and `expo-image-manipulator` are native. Check camera and library permissions, photos uploading (and showing from `mediaUrl` after the local copy is gone), the expense limits, and airplane mode.
- **Deploy the PowerSync config** with `country_id` on `movement_types` (komerza-api `.server/powersync/config/sync-config.yaml`). Until then movement types aren't filtered by country.
- **`pre_movement_review` notification:** route to `/approvals` once notifications exist (NOTIF-38).
- **WebP on iOS:** check on a device that photos save as WebP (the Expo docs don't confirm WebP encoding on iOS).
- **More tab:** still a placeholder. "Pendientes de aprobación" is a plain link there for now.

- **Check every entry screen on a device.** It needs a new dev build (`pnpm android`): the installed one lacks `react-native-svg` and `expo-navigation-bar`.
- **Clean up on new pairing:** `pair()` doesn't wipe local data when a new pairing starts (legacy did, PAIR-17). If the app dies during unpair, old data could remain.
- **Toasts:** the toast component (Figma `notificacion`) isn't built. Errors show inline for now.
- **Change PIN screen:** still a placeholder (`settings/change-pin`).
- **Missing Figma frames:** the "Abrir caja" dialog, the lock overlay and the download screen have none. They were built in the login style; design should review.
- **expo-doctor:** reports duplicate dependencies and 6 outdated packages. These failures existed before this work.
