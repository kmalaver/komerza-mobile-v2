# Design gaps

Where Figma ("Komerza New") and the legacy specs (`docs/features/`, removed in `c06126c`; read them with `git show c06126c^:docs/features/<file>.md`) disagree or one of them is missing something, and what v2 does about it. One section per screen. Items marked **Needs decision** wait for the product/design owner.

Figma copy is placeholder Spanish. Every text in the app follows [i18n/GLOSSARY.md](i18n/GLOSSARY.md), so wording differences from that are not listed here.

## Entry flow

Figma: page "Login - Home - alertas - Perfil", section `login-home-alertas`: pairing `4815:14356`, login `4814:13864`, login with the "Lo sentimos" dialog `4815:14469`, splash `4815:14533`.

### Pairing (`/sync`), spec `pairing.md`

| Item | Figma | Spec | v2 |
| --- | --- | --- | --- |
| Language switch | Missing | PAIR-19 | Added: outlined pill top right, opens the language options in a sheet. |
| Version footer | Missing (only the contact line) | PAIR-20 | Added under the contact line. |
| "Contáctanos" link | Present, no target | Not in legacy | Opens `CONTACT_URL` (`src/config/app-info.ts`). **Needs decision:** the real URL; `https://komerza.co` is a placeholder. |
| Registering / registration failed / offline states | Missing (only "Validar vinculación") | PAIR-11, PAIR-12 | Button reads "Registrando…" (disabled) or "Reintentar registro"; errors and "needs connection" show as text under the button. |
| "Not paired yet" / check failed feedback | Missing | PAIR-14, PAIR-15 (toasts) | Text under the button after a check. The `notificacion` toast isn't built yet. |
| Approval detection | Manual button | Manual button; auto-detection is an open question | Manual only, as in Figma and legacy. Registration is still automatic. Auto-checking would re-pair right after a local unpair, because the server keeps the device paired until the web app unlinks it. |

### Unlock (`/unlock`), specs `auth-pin.md`, `home.md` (access screen)

| Item | Figma | Spec | v2 |
| --- | --- | --- | --- |
| "Bienvenido" + today's date | Missing | HOME-01 | Left out, following Figma. |
| Unit card label "Límite de ventas" | "Límite de ventas" | "Límite de créditos" | "Límite de créditos" (glossary: no "venta"). |
| Unit card folded/unfolded | Both shown (folded in `4815:14469`) | Always visible | Open by default, tap to fold. |
| Missing values | "--" for one limit | "-" for unit, 0 for limits | "-" for the unit, "--" for cash number and limits (0 would read as a real limit). |
| Password terminology | "Contraseña" | "Contraseña" at login, "PIN de seguridad" in settings | "Contraseña" everywhere, including the change screen (product decision). |
| Password rule | — | Exactly 4 characters, no digit check (AUTH-02) | Exactly 4 digits, same rule as change PIN. |
| Wrong password | — | Toast (AUTH-08) | Error on the field (no toast component yet). |
| Pull-to-refresh | Not shown | Legacy access screen | Kept: re-reads the unit and the cash. |
| Unpair | Missing | Hidden in legacy (F3) | Dev builds only, as a footer link. **Needs decision:** whether users get a manual unpair. |
| Cash check at login | — | Server first, local fallback (HOME F1) | Local open-cash guard; the server's verdict arrives by sync. |

### Cash closed (dialog on `/unlock`), specs `home.md` F1, `cash.md` 4.1

The legacy flow, as in Figma: there's no separate screen. A correct password without an open cash keeps the login and shows a dialog over it.

| Item | Figma | Spec | v2 |
| --- | --- | --- | --- |
| No open cash, and the unit can't open its own | "Lo sentimos" dialog, "Entendido" | Same modal | Same. "Entendido" (or back) locks again, back to the password. If the office opens the cash while the dialog is up, the app moves in on its own. |
| The unit may open its own cash | Missing | "Abrir caja / ¿Deseas abrir la caja?" modal | Same dialog style: "Caja cerrada" with "Abrir caja" (online only) and "Cancelar" (locks again). |
| Opening, offline and error states | Missing | Toasts | Download progress after opening; offline and API errors as text in the dialog. |
| Cash closes mid-shift | — | Back to the access screen, password again (AUTH-14) | Back to the login with the dialog explaining why. |

### Lock overlay (back from background)

New in v2: no Figma frame or legacy spec. It shows the same login view over the app's screens (not over `/unlock`, which is already a lock).

### First download / opening the cash

No Figma frame. The hidden "Home/Preload" prototype frame is a skeleton of Home, not a download screen. Uses the login layout with a title, progress bar, percentage and status text.

### Logo size

The login frames draw the vertical logo at 245×128. v2 uses 96 high (about 183 wide), because the full size crowded the content.

### Splash

The Figma frame is an empty rectangle. The existing `AnimatedSplash` is unchanged.

## Operations

Figma: page "Operaciones" `698:8368` (dashboard `5185:5056`, with toast `5190:63453`; new income/withdrawal/expense forms from `5185:5115`; detail `5185:5190`; edit `5189:62890`; delete dialog `5190:63239`). Expense requests are on the Más page: "Preegresos" `5211:5657`, detail sheet `5211:35776`. Spec: `operations.md` (OPS), plus `cash.md` CASH-02 for the balance.

### Operations tab (`(tabs)/operations`)

| Item | Figma | Spec | v2 |
| --- | --- | --- | --- |
| Header | Title, bell and avatar ("FR") | Header | Module name with the same notifications and profile buttons as Home (`MainPageHeader`). The avatar opens the profile; the bell does nothing yet (notifications not built). |
| Overview card | "Ingresos de hoy" (only on two of the three dashboard frames) | — | Left out (product decision), like the first dashboard frame. |
| Category filter | Single-select tabs: Todos / Ingresos / Retiros / Gastos | Multi-select chips with counts; `sale` chip when > 0 (OPS-05/06) | Tabs, as in Figma. No counts. `sale` movements with a type show as Gasto (OPS-08) under Todos and Gastos. |
| Search | Field, no behavior shown | 800 ms debounce (OPS-03) | Filters while typing, with no debounce (local data). Ignores accents and case. Matches type, comments, amount and category label (OPS-04 without id or direction). |
| Card date | "30 de marzo" | Date and time | Date in the app language (`formatDate`). |
| Loading / empty / error | Missing | Spinner; "No hay movimientos"; errors shown as empty | Spinner; empty state with a hint; "no results" for a search; load error with "Reintentar". |
| Offline | — | Fully local | Nothing to show: everything reads and writes locally. |
| "Actividad reciente" title | — | Shown above the search | Left out (product decision): search and tabs open the activity card. |
| Shortcut and tab order | — | Gasto, Retiro, Ingreso | Ingreso, Retiro, Gasto, for the shortcuts and the tabs (product decision). |
| Row category | — | From the movement type (OPS-08) | From the movement's own `category` column, then the type's. They differ only when a row's two disagree. |

### New movement (`operations/new?category=`)

| Item | Figma | Spec | v2 |
| --- | --- | --- | --- |
| Header | "Nuevo ingreso/retiro/gasto" | Back "Operaciones" + big category title | Figma. |
| Photos | "Adjuntar foto" → float menu Fototeca / Cámara | Two buttons (gallery, camera) | One button. **The menu is a bottom sheet:** `@expo/ui` has no universal anchored menu yet. Up to 5 photos, compressed when picked to 1200 px WebP at 0.5 (legacy: 1024 px WebP at 0.5). |
| Save button state | Disabled (gray) until the form is filled | Disabled while invalid or over a limit (OPS-23) | Disabled only over a limit. While invalid it stays enabled and shows the errors on press (`forms` skill rule). |
| Expense limits | Missing | Warning, save disabled (OPS-20/22) | Red warning box in the bottom bar; "Guardar movimiento" disabled; **"Enviar a estudio" stays enabled** (product decision). Pending requests don't count. Approved ones count once the server's movement syncs. |
| No-photos dialog | Missing | "Movimiento sin imágenes" modal (OPS-24) | Same dialog style ("Agregar imágenes" opens the photo choice). Asked only once the rest of the form is valid. |
| No descriptions for the category | Missing | — | Hint under the field: ask the office to create them. |
| Movement types by country | — | Unit's country or none (OPS-16) | Same. The v2 `movement_types` stream lacked `country_id`, so it was added (komerza-api `sync-config.yaml`). Until that's deployed the column is null and every type shows. |
| Max amount | — | 99,999,999 form vs 999,999,999 data | 999,999,999 for both. |
| Save error | Missing | Generic toast (LI-171) | The real reason in the form's error banner (e.g. "No hay una caja abierta"). |
| After saving | Toast "El movimiento se creó exitosamente" on the dashboard | Replace to the tab | Back to the tab, with the toast. "Enviar a estudio" shows "El pre-egreso se envió a estudio". |

### Movement detail (`operations/[id]`)

| Item | Figma | Spec | v2 |
| --- | --- | --- | --- |
| Presentation | Full screen | Bottom sheet | Full screen, as in Figma. |
| Delete | Confirmation dialog | Immediate, no confirmation (OPS-11, LI-172) | Figma's dialog. File rows are deleted with the movement in one transaction (LI-174). |
| Edit/Delete for non-manual movements | — | Offered for any listed movement (OPS-13, LI-173) | Hidden for categories other than income/withdrawal/expense, so loans and the cash stay in sync. |
| Missing movement | — | Spinner forever (LI-175) | "Este movimiento ya no existe" with a back button. |
| Photo viewer | — | Full-screen viewer | Tapping a thumbnail opens the photos full screen (swipe between them, "2 / 3"). No pinch-to-zoom yet. |

### Edit movement (`operations/[id]/edit`)

| Item | Figma | Spec | v2 |
| --- | --- | --- | --- |
| "Tipo" radios | Editable | Category from the movement type | **Read-only.** The API's PATCH only accepts description, amount and type, not direction or category. To change the type, delete and create again. |
| Removable photos | Every photo | Only files added in this cash (OPS-35) | Every photo: only the open cash's movements are on the device. |
| Save | "Guardar cambios", disabled until changed | "Actualizar movimiento" | Figma. Also disabled over a limit (edit math swaps the original amount). |

### Expense requests (`approvals`, linked from Más)

| Item | Figma | Spec | v2 |
| --- | --- | --- | --- |
| Screen | "Pendientes de aprobación" with tabs Pre ventas / Pre egresos | "Pre-egresos" list (OPS-38) | Figma's screen. The Pre ventas tab ("Solicitudes de crédito") lists loan applications (see [Sales](#sales)). |
| Card | Red down arrow for Gasto | Same card as operations | Same icon per category as the Operations tab. Status tag replaces the date. |
| Detail sheet | Status tag; "Cancelar solicitud" button | Read-only, reject reason when rejected (OPS-39) | Read-only, with the reject reason. **No "Cancelar solicitud":** the API accepts only inserts on `pre_movements`. **Needs decision:** an API endpoint if cancelling is wanted. |
| Status labels | "Pendiente" | Pendiente / Aprobado / Rechazado | Glossary: Pendiente / Aprobada / Rechazada. |
| Empty / loading / error | Missing | Blank list | Same states as the Operations tab. |
| Opening tab | — | Two separate screens | Opens on Pre ventas, the first tab (product decision). No "Actividad reciente" title on either tab. |
| Search | — | Also by request id, and expense requests by direction (in/out) | Same fields as the Operations tab (no id, no direction) and, for applications, client name, alias, document and consecutive; accent-insensitive, no debounce (product decision). |

## Sales

Figma: page "Ventas" `449:25556` (tab `5810:85142`, preloader `4886:12182`; "Cliente registrado" `5075:75821`; new loan `5108:1862`, by frequency `5117:59288` / `5766:107570` / `5766:107772` / `5766:107864`, actions dialog `5154:79208`; toasts on the tab `5154:79494`, `5154:79894`; detail `5374:28030`, overdue `5374:32215`, history `5812:88422` / `5812:88751` / `5812:89068`; edit `5379:32348`, delete-photo dialog `5379:32702`; semaphore chips `5807:28017`). Specs: `sales.md` (SALE), `pre-sales.md`, `geolocation.md` (GEO); `cash.md` and `collections.md` for the parts loans touch. Figma says "venta"; the app says "crédito" (glossary).

### Loans tab (`(tabs)/sales`)

| Item | Figma | Spec | v2 |
| --- | --- | --- | --- |
| Entry points | One "Nueva venta" shortcut | Two cards: "Cliente nuevo" / "Cliente registrado" | Figma's single shortcut, to "Cliente registrado", which has "Registrar nuevo cliente" at the top (Figma's flow). |
| Filters | Filter icon next to search, no frames for what it opens | Chip rail: "Creados hoy" / "Cancelados" + "Con pago" / "Sin pago", with counts (SALE-06..11) | The chips sit inline under the search, in one scrolling rail (scope chips, a divider, payment chips; legacy's layout), with counts. **Each group takes one chip at most** (Creados hoy or Cancelados; Con pago or Sin pago; tapping the picked one clears it): a deliberate change from legacy, where chips of a group combined. The counts ignore the search. There is no "all loans" view, as in legacy's current list (its old one went away in `b3fd596`; the active loans outside the route are "No programadas" in Collections). Pages of 30 load on scroll; the search applies 300 ms after typing stops and its text is local to the search box. Default "Creados hoy" (SALE-06). The header (title, shortcut, search, chips) stays fixed and only the list scrolls, as in legacy. |
| Card | "sell-card": status, ID venta, interés, valor de cuota, frecuencia, cuotas, pago, saldo, valor de venta; Editar + Pagar | Status, frequency, installment, count, paid ("-" when 0), semaphore, balance; Pay only when active | Figma's card plus a semaphore row (icon and installments ahead/behind, SALE-20). "Editar" only while it can be edited (SALE-81); "Pagar" only while active (SALE-19). The last line is the loan amount (principal). |
| Status labels | "Activa" | active / with payment / paid off / void | Glossary: Activo / Con pago / Cancelado / Anulado. |
| Loading / empty / error | Preloader frame (skeleton) | Spinner; "No hay créditos en esta caja."; error + Reintentar | Spinner (as Operations), empty state with a hint, "no results" for a search/filter, load error with "Reintentar". |
| No open cash | — | "No hay caja abierta." + Reintentar (SALE-04) | Not reachable: the app's guard needs an open cash. The list would be empty. |
| Created / sent toasts | Toast with title + body | Toasts | `showToast` with one sentence (the toast has no title yet). |

### Client picker (`sales/select-customer`)

| Item | Figma | Spec | v2 |
| --- | --- | --- | --- |
| Screen | "Cliente registrado": new-client shortcut, search, client cards with "Ver información" | customers.md | As in Figma. Lists the active clients with no unfinished loan, as legacy (CUST-40). One with a loan made in the open cash still shows; the loan form refuses them (CUST-45; customers.md open question 10). Search ignores accents and matches name, alias, document and ID, and applies after a short pause. Tapping the card's top starts the loan; "Ver información" opens the client (placeholder until Customers). |
| "Registrar nuevo cliente" | Multi-step "Nuevo cliente" frames | customers.md | Opens the new client form (below). |
| Empty / error | Missing | — | Empty state with a hint, "no results", load error with retry. |

### New loan (`sales/new?customerId=`)

| Item | Figma | Spec | v2 |
| --- | --- | --- | --- |
| "Inicio del pago" date | Date field on weekly/semi-monthly/monthly | Never set by the UI (open question) | **Product decision: not shown.** The device always sends `payment_start_date` = tomorrow in the unit's time zone (what the API asks of v2, `FECHAS-CUOTAS.md`). The payment-day field shows when the first installment falls. |
| Payment day | "Día de pago" select | Hidden for daily; weekdays; weekdays + "Quincena fija (15 y 30)"; days 1–31. Optional (SALE-31) | Spec, in Figma's select. Clearable ("Sin día fijo"). |
| Installments | − / + stepper ("app-add-input") | Number | Figma's stepper (`StepperInput`), typing still allowed. |
| Interest | Plain field | Percentage, 2 decimals | "Interés (%)" with decimals. Changing the frequency brings its default interest and installments (SALE-24). |
| Installment value | Read-only field | Live, 2 decimals (SALE-29) | Same. The bottom bar also shows the total with interest. |
| Actions | Two buttons in the bar, then an "Acciones disponibles" dialog | Primary button → action dialog (SALE-37) | **Two buttons, no dialog:** "Registrar crédito" (disabled while out of policy) and "Enviar a estudio". The dialog repeated the same choice one tap later. Why a direct loan isn't possible (SALE-32/36) is an `Alert` (warning tone) in the form card under the installment value, not in the bar: Figma has no notice at all, and a list of reasons inside the dark bar pushed the buttons around. The bar keeps the two buttons and the total. |
| Customer with an active loan | — | "No puedes crear un crédito", no actions (SALE-35) | An error `Alert` under the client header; both buttons disabled. |
| Pending application | — | Legacy rejects a second application on save | A warning `Alert` under the client header; "Enviar a estudio" disabled. A direct loan is still allowed (legacy rule, kept). |
| No photos | — | "Crédito sin imágenes" dialog (SALE-38) | Same, once the rest is valid. |
| Identity verification | — | Gate before saving (SALE-39) | Built (see "Identity verification" below): after the photos question and before the location. "Continuar como solicitud" saves an application instead. |
| Location | — | Chip + acquire before the write (SALE-40, GEO) | Built. The chip shows under the photos while the org's policy asks for it; "required" can block with the "Se necesita tu ubicación" dialog. Edits record no location. |
| After saving | Toast on the tab | Replace to the loan (SALE-42); application → tab | Loan: back to the tab with the loan's detail on top (not the form or picker). Application: back to the tab. Both with a toast. |
| No enabled frequencies | — | — | Hint under the frequency: ask the office to configure them. |

### New client (`customers/new`), spec `customers.md`

Figma: "Nuevo cliente/Formulario" `5042:5497`, "Formulario completado" `5066:73051`, document type sheet `5066:72837`, "Paso 2" `5066:73255`.

| Item | Figma | Spec | v2 |
| --- | --- | --- | --- |
| Steps | "Paso 1 de 3" / "Paso 2 de 3" | 2 steps, 3 with verify-first (CUST-01) | Same: "Paso 1 de 2", or "Paso 1 de 3" with the document first when the organization verifies first. No loader while the policy is read: it is cached on the device and read at once (CUST-02). |
| Fields | Two versions: the long one adds "País de nacimiento", "Departamento", "Ciudad" | Type, document, names, last names, alias, birth date, email, phone, neighborhood, address, comments (CUST-10..20) | The newer frame's order with the spec's fields. No country / department / city: the customer table has only `city_id`, which comes from the unit (CUST-33), and no city catalog syncs. |
| Step 1 button | "Guardar cliente" | "Siguiente" | "Continuar": it doesn't save yet. |
| Reference | "Referencia (opcional)": name, phone, "Teléfono (opcional)", address, comments | Name and phone required; "Continuar sin referencia" button (CUST-26..29) | Figma's optional reference: all empty means none, once anything is typed name and phone are needed. No second phone (the table has one); email instead, as in the spec. No "Continuar sin referencia" button: "Guardar cliente" with nothing typed does that. |
| Phone placeholder | "+57" | Hard-coded "+57" (open question 5) | No placeholder: units are in several countries. |
| Birth date | Optional | Any date (CUST-20) | Optional, no future dates. |
| Document type names | Spanish | Translated by code, else the stored name | Same. |
| Duplicate document | — | Any client of the organization (CUST-31) | Checked against the clients on the device (the unit's: the stream syncs only those). Shown in the error banner on the reference step. |
| Back | Back arrow | Back on step 2 goes to step 1 (CUST-05) | Same for the header, gesture and hardware back; "Volver" too. The personal info is kept. Leaving with input asks first. |
| After saving | — | Replace with the new loan form (CUST-09) | Same, with a toast. |
| Identity gate after creating | — | Runs with `customer_created` (CUST-39) | Same, before opening the loan form; the result is ignored. |

### Client detail, edit and references (`customers/[id]`), spec `customers.md`

Figma: "Detalle del cliente" `5094:79157`, "/Referencias" `5812:88555`, "/Ventas" `5812:89281`. There are no frames for editing a client, the reference form or deleting a reference.

| Item | Figma | Spec | v2 |
| --- | --- | --- | --- |
| Header tag | Semaphore tag ("Adelantado") | Not mentioned | **Product decision: not shown.** Name and "ID {consecutive}" only. |
| Details fields | Documento 2, Ciudad, "Fotos – Ver más" | Name, alias, ID, document, mobile, address (CUST-60) | The spec's fields plus email, neighborhood, birth date and comments. No second document or city (no column / catalog) and no photos (`customer_files` isn't synced). |
| Tabs | Detalle / Referencias / Ventas | Details / References / History | Detalles / Referencias / Historial ("crédito", not "venta"). |
| History | Loan cards | Newest first, any unit (CUST-64) | Loan cards that open the loan, without Editar / Pagar. The loans on the device plus the older ones from the server's history (cached; "Ver créditos anteriores" pages on). Only the device's unit. Offline without a cached copy: "Los créditos anteriores necesitan conexión". |
| Actions | "Editar" and "Volver" on every tab | Edit (needs `can_edit_customer`), Renew, Add reference | "Editar" on every tab; "Agregar referencia" on References; "Nuevo crédito" when there is no active loan (CUST-62). No "Volver": the header has it. |
| Permissions | — | Open question 6: only edit checked in legacy | **Product decision:** editing the client and adding, editing or deleting references all need `can_edit_customer` (buttons disabled; the forms show a message). |
| Edit client | Missing | Same fields as registration (CUST-70..78) | The registration fields, filled in. A duplicate document shows in the error banner. A cleared birth date is saved empty (legacy kept the old value). |
| Identity-locked fields | — | Hidden, shown in the verified card, never written (CUST-72) | Same, with the caption "Estos datos se verificaron…". The repository skips the locked columns on save, whatever the form sends. |
| Reference form | Missing | Name and phone required (CUST-80) | Same fields as the new-client reference step, name and phone always required. |
| Delete reference | Missing | Confirmation, then hard delete (CUST-85) | `confirm` dialog, then a toast. |
| Missing client | — | Blank fields (CUST-66) | "Este cliente ya no existe" with a back button. |

### Loan detail (`sales/[id]`)

| Item | Figma | Spec | v2 |
| --- | --- | --- | --- |
| Customer card | Avatar, name - alias, ID cliente, status, document, ID venta, "Editar" | Same; edit gated by `can_edit_customer` (SALE-84) | Same, except "Editar" is **hidden** (not disabled) unless the unit allows it: a disabled button would let the tap through to the card, which opens the client. |
| Tabs | Detalles / Histórico | Same | Detalles / Historial. |
| Progress box | Balance, bar, paid / total | Balance ≥ 0, percent 0–100 (SALE-68/69) | Same. |
| "Días en mora" | `icon-state` + number | late = \|diff\| when behind (SALE-74) | **"Cuotas en mora"**: the number is installments, not days. The tile uses the semaphore colors (ahead blue, on time green, falling behind yellow, overdue red) and the label adds the status. |
| Frequency | Missing | — | Added to the rows. |
| History | Expandable "Pago cuota" / "No pago" rows | Payments + missed payments newest first; initial payment; balances after each (SALE-77..80) | Same. A missed payment without reason or comments doesn't expand. |
| Remote history | — | Fetches the server when local installments are missing (SALE-76) | A loan no longer on the device (finished long ago) comes from the server's history, cached for offline. Read only: no Pagar / Editar. Offline without a cached copy: "Disponible con conexión". |
| Actions | "Pagar venta", "Editar venta" | Pagar always; Editar without payments and not from an application; Renovar when inactive (SALE-81..83) | Same rules. "Pagar crédito" opens a placeholder until Collections. "Renovar crédito" opens a new loan for the client. |
| Missing loan | — | Blank fields | "Este crédito ya no existe" with a back button. |

Policy limits (SALE-32/46): an amount over the maximum, negative interest and a frequency's fixed installments or interest only keep the *direct* loan out, as in legacy; the form accepts them so an application can still be sent. (v2 limits that legacy didn't have: up to 365 installments, 1000 % interest, 500 characters of comments, 5 photos.) `createSale` and `updateSale` check the same rules again at the write (SALE-46/90), in case the unit changed while the form was open.

### Edit loan (`sales/[id]/edit`)

| Item | Figma | Spec | v2 |
| --- | --- | --- | --- |
| Photos | Delete icon on each + "eliminar foto" dialog | Removable if added during the open cash (SALE-94) | Spec: the photos saved since the cash opened show in the form with a delete button (no confirmation dialog: nothing is lost until "Guardar cambios"); older ones stay read-only. Needs the API's `DELETE` on `sale_files`. |
| With payments | — | Redirects to the detail (SALE-85) | Shows "Este crédito ya tiene pagos y no se puede editar" with a back button (no navigation from effects). The card and detail don't offer "Editar" then. |
| Out-of-policy terms | — | Same validation as create (SALE-90) | "Guardar cambios" disabled with the reasons listed. |
| Save | "Guardar cambios", disabled until changed | — | Figma. Back to where it was opened from, with a toast. |
| Empty comments | — | Empty keeps the previous comments (SALE-91) | **Saved empty** (product decision): clearing the field removes the comment. |

### Loan applications (Pendientes de aprobación → Pre ventas, `presales/[id]`)

| Item | Figma | Spec | v2 |
| --- | --- | --- | --- |
| List | Tab on the approvals screen, no card frame | Card with status, installment, count, total, amount (pre-sales.md 3.2) | `SellCard` with the review status. Search by client. |
| Detail | Missing | Read-only, no status or amount (3.3) | Read-only with status, reject reason, amount, total, terms, comments and photos, plus "Ver crédito" once approved and synced. |
| Which applications | — | Created since the cash opened | The ones on the device: the stream only syncs the last cash's applications. |

### Semaphore and installments (how v2 computes them)

- **Installment dates** follow the server's rule (`scheduleStart` + `CalculateInstallmentDates`, komerza-api `installments.go`), ported to `src/features/sales/installments.ts` with the server's own test cases. v2 doesn't sync `sale_installments`.
- **Semaphore** follows the server's formula (`semaphore.go`): whole installments paid (floor), minus installments due by today (or by the day it was paid off), plus each period past the last date, plus a grace of 1 for daily loans with nothing recorded today. Legacy rounded paid installments to 2 decimals before flooring; the results only differ right at an installment boundary.
- **"Today" and the grace day use the unit's time zone** (`units.timezone`, Bogotá when missing), like the server's installments. The server's semaphore still uses Bogotá for every unit (`FECHAS-CUOTAS.md`, pending there).
- Paid-off loans with a stored diff use it (SALE-67).

### Identity verification (Didit), spec `identity-verification.md`

No Figma frames. **Experiment**: everything is in `src/features/identity/` plus the `identity` locale files; the rest of the app touches it only at lines marked `identity verification` (grep for it) and in app.json / app.config.ts (Didit plugin with NFC off, `plugins/without-didit-biometric.js`) and jest.setup.ts. Removing it = delete those.

| Item | Spec | v2 |
| --- | --- | --- |
| Gate screens | One full-screen modal: progress, consent, result, "No se puede verificar ahora" (§3) | Same views, texts and buttons, with v2 components. Haptics: success when verified, warning on the other results. |
| Verify-first document step | CUST-50..59 | Same. "Ya es cliente" card with "Ir al crédito" / "Ver cliente" (replace) and "Usar otro documento". |
| "Unverified, only as application" from verify-first | Dropped (open question 1/8) | Same as v1 (product decision): the loan's gate decides again. |
| Policy cache | AsyncStorage, tied to the device token (IDV-55) | MMKV, same rule, read synchronously (like the location policy). |
| Upload wait | Polls the PowerSync queue up to 30 s (IDV-14) | Same, with the upload queue count. |
| Didit SDK | 4.15.2 | 4.16.2 (TurboModule). Biometric permissions removed and NFC off, as in v1. Needs a new dev build. |

### Location (geolocation.md)

| Item | Figma | Spec | v2 |
| --- | --- | --- | --- |
| Chip, explanation and blocked dialogs | Missing | GEO-14..65 | Built in the app's style: `Tag` with a location icon; explanation via `confirm`; "Se necesita tu ubicación" dialog with Reintentar / Abrir ajustes (or Activar ubicación) / Cancelar. |
| Policy cache | — | AsyncStorage, bound to the device token | MMKV (device storage), bound to a hash of the token. Refreshed on start and on return to the foreground, at most every 10 minutes. |
| Mocked fixes on iOS | — | Never flagged | expo-location 58 reports `mocked` on iOS too; it's used. |
| Policy cache at startup | — | Applied at once (GEO-12) | Read again when the device token loads from secure storage (and on re-pairing, which also allows an immediate refresh). Before, it was read before the token and came out empty on every cold start. Same for the identity policy. |
| Geo row fails to write | — | Logged, the operation is kept (GEO-68) | Same as legacy. |
| Texts | — | Short chip labels, hints in the dialog | Legacy's texts: chip "Sin permiso de ubicación" / "Ubicación imprecisa · ±N m"…; dialog reason with what to do, then "Tu organización exige la ubicación para…"; the explanation ends with "A continuación el teléfono te pedirá el permiso". Titles stay v2's ("operaciones", "Se necesita tu ubicación"). |
| Permissions declared | — | When in use only | Same: app.json turns off "always" and background location. |

## Photos and uploads

No Figma frame beyond "Adjuntar foto". Legacy: `ImageUploader`, `AttachmentManager`, `@powersync/attachments`.

| Item | Legacy | v2 |
| --- | --- | --- |
| Sources | Two buttons (gallery, camera) | One button and a sheet (see Operations). |
| Limit | 5 per gallery pick, no total | 5 in total per record (minus the read-only photos on loan edit). |
| Compression | 1024 px WebP 0.5, after the picker's own 0.7 pass | 1200 px WebP 0.5, one pass, rotation applied. |
| Camera denied | `Alert` telling to go to settings | Text under the button plus "Abrir ajustes" (lock suspended). The gallery needs no permission. |
| Pending file path | Relative to the documents folder | Only the file name, found in the uploads folder (iOS moves the app's folder on updates; full paths saved by earlier v2 builds are found by name too). |
| Photo removed or record deleted before upload | Its local attachment was removed: never uploaded | Same: its upload is canceled in the same transaction and the worker deletes the file. |
| Save refused or failed | Copies made before the write stayed | The copies made for it are deleted. |
| Upload refused by the server (4xx) | Retried for 24 h, then archived | `failed`, queued again on the next 3 worker starts (sync connection), then left. |
| Retries | Every 30 s; one failing file blocked the rest | Backoff per file, offline waits for the network, others keep going. |
| `metadata.uploaded_by` | On every `*_files` row | Only on loans and applications (product decision: kept as is). |
| Payments | Photos picked but dropped | Saved and uploaded (see Collections). |

### Sincronización (`settings/sync`, from Más and the header)

No Figma frame and no legacy screen: legacy only showed the first download. Built from existing components (Card, DataRow, CardMenu, IconState, EmptyState).

| Item | v2 |
| --- | --- |
| Header | A third button on every tab root: `cloud_done` (all sent), `cloud_upload` (changes or photos waiting), `cloud_off` (waiting, offline), `sync_problem` with the dot while there are errors the user hasn't opened. |
| Status | Synced / syncing / data to send / offline / last sync failed; last sync time; changes and photos waiting. |
| "Sincronizar ahora" | Queues every photo again (failed ones too, past the worker's 3 retries) and reconnects PowerSync, which uploads the pending changes and asks for a fresh checkpoint. Waits up to 60 s for it; disabled offline. |
| Space | App data (SQLite pages), photo copies on the device (pending and those uploaded in the last 3 days), pending changes. |
| Queued photos | Queued and failed ones with thumbnail, size, attempts and the last error. No per-photo retry: "Sincronizar ahora" retries them all. |
| Errors | Changes the server refused (`sync_rejections`, its message as sent, what it was, code and row id for support) and failed photos. Opening the list clears the header dot (device only). |

## Collections

Figma: page "Recaudos" `576:54370` (tab `5266:39016`, filters `5266:39102`); section "Pagar venta" `5381:33872` (Cuota `5381:34585`, Otro valor `5808:69983`, Total `5808:69880`, loading key `5809:70110`, key requested `5809:70206`, wrong key `5809:70312`, full form `5809:70422`, loading `5810:70530`, confirmations `5382:36927` / `5382:37139`); section "No pago" `5812:87157`. Spec: `collections.md` (COLL). Figma says "venta"; the app says "crédito".

### Collections tab (`(tabs)/collections`)

| Item | Figma | Spec | v2 |
| --- | --- | --- | --- |
| Filters | Filter button opens a sheet with checkboxes: status, frequency | Chip rail with "No programados" (COLL-11..19) | **Legacy's chip rail** under the search (status, a divider, frequency, a divider, "No programados"), not Figma's sheet (product decision). Within a group picks add up (COLL-13); each tap applies at once. Counts follow the search; status and frequency count what the list can show (the route, or only the loans outside it with "No programados" on), and "No programados" always counts the loans outside the route (COLL-18). Default "Pendientes" (COLL-11). The header stays fixed and only the list scrolls, as in legacy. |
| Card | Semaphore `icon-state` tile before the name; two stacked tags (status or semaphore, "En mora (2)" only when late, and the frequency); five rows: installment value, pending installments ("10 /20"), interest, paid, balance; "Pago" / "No pago", or "Renovar" alone when paid off; 12px padding | Same, with the status chip; "Pago" / "No pago" always, "Renovar" added when paid off (COLL-21..24) | As Figma (`SellCard` gained `compact`, `leading` and `secondaryTag`). The tile and tag are the **semaphore** for a pending loan and the collection status for one paid today, missed today or paid off. **Interest is shown as money** (total − amount), as Figma does; the loans card shows the rate. "Pago" is what this cash took ("-" if nothing). No semaphore or frequency rows (they're in the header). Legacy's buttons: "Pago" / "No pago" always, plus "Renovar" on its own line when paid off (COLL-24). |
| "Missed payment today" | — | `created_at ≥ opened_at` (COLL-07) | By `cash_id`, as the writes are (closes open question 8). |
| Loading / empty / error / no cash | Missing | Spinner; "No hay recaudos pendientes."; no error state | Spinner, empty state with a hint, "no results" for a search/filter, load error with "Reintentar". Without an open cash or a route snapshot the list is empty (COLL-01/02). |
| Search | Field with a search icon | Instant (COLL-12) | Local text, applied 300 ms after typing stops. |

### Pay (`collections/pay?saleId=`)

| Item | Figma | Spec | v2 |
| --- | --- | --- | --- |
| Summary | Name, ID, date, document, late days, total balance | COLL-27 | Name, ID, creation date, document, **"Cuotas en mora"** (the number is installments, like the loan detail), total balance, never below zero (COLL-27). |
| Payment type | Segmented Cuota / Otro valor / Total | COLL-28..32 | The same three, as `Chip`s (no segmented component yet). Switching mode clears the "other" amount. |
| Method | "Efectivo" / "Transferencia" | cash / electronic | Same labels; stored as `cash` / `electronic`. |
| Approval code | Blue "Solicitar llave de aprobación" in the card; after asking, a toast and the field; wrong code: red text + "Solicitar nueva llave"; "Registrar pago" disabled | Local 4-digit code, key optional on save (COLL-40..43) | **Product decision: no code without a valid key.** The request is a `payment_approvals` insert (the server forces `pending`); the office approves on the web and sets the code, which arrives by sync and fills the field. Saving past the unit's limit (`max_payment_limit`) needs an approved, unused code of the loan with an amount within ±1; the repository checks it again and marks it used. As legacy (COLL-41), the field takes the approved code for the current amount (±0.1) whenever the amount or the office's answer changes, and is cleared when there's none. |
| Replacing a payment | — | One payment per loan per cash; a new one replaces it silently (COLL-45) | **Product decision: silent, as legacy.** Risk: a second partial collection the same day replaces the first without a warning. Allowed amount = balance + what this cash already took. A payment also removes the loan's missed payment of the cash. |
| Confirmation | Full screens "Pago exitoso" / error with a balance bar, "Re-intentar", "Consultar ventas", "Ir al inicio" | Toast and back (COLL-51) | Toast and back (Créditos' pattern). **Needs decision:** build Figma's confirmation screens? |
| Locked loan (renewed / pending application) | Missing | COLL-36/37 | Error alert and the button disabled; the repository refuses too. |
| Errors | Missing | Toast | Banner on the form (`FormScreen`); amount over the allowed: error on the field. |
| Photos | "Adjuntar imagen" | Up to 5 (COLL-50) | `FormPhotoInput`, up to 5, saved as the payment movement's files (`unit_cash_movement_files`). |

### Missed payment (`collections/unpay?saleId=`)

| Item | Figma | Spec | v2 |
| --- | --- | --- | --- |
| Form | Reason select + comments | COLL-53..57 | Same. Active reasons only; the button is disabled if there are none. Comments up to 500 characters (legacy had no limit; same limit as the loan form). |
| Confirmation | "Confirmación/No pago exitoso" screen | Toast | Toast and back. |
| Replacing | — | A missed payment deletes the cash's payment of the loan with no warning (COLL-55) | **Product decision: silent, as legacy** (same risk as above). |

## Home, profile and password

Figma: page "Login - Home - alertas - Perfil", section `login-home-alertas`: home `5345:43243` (amounts hidden) and `5754:61757` (shown), notifications `4860:20854`, profile `4860:20456` / editing `4919:13906`, change password `4903:47159` / `4909:70713` / verifying `4908:47685`, success toast `4919:13830`.

### Home (`(tabs)/index`), spec `home.md`

| Item | Figma | Spec | v2 |
| --- | --- | --- | --- |
| Greeting | "¡Hola Camilo!" | Commented out in legacy | Shown, with the advisor's first name ("¡Hola!" when missing). |
| Unit | Gray tag "Unidad: 1234 - Ventas unitarias" | "ID unidad" and "Unidad" rows (HOME-18) | Figma's tag with both values; the name part is left out when empty. |
| Cash card | Legend + donut "Progreso" + eye toggle + date/time | Four amounts, no progress on Home (HOME-20..24) | Figma's card with the legacy formulas. Progress = recaudo actual / pretendido (legacy close-cash formula); the ring stops at 100 %. Amounts start hidden, as in Figma's first frame. The date/time is when the amounts were last computed (they refresh whenever their tables change), not a clock (product decision). |
| Shortcuts | Clientes, Recaudo, Pendientes por aprobar (badge) | Nuevo cliente, Cliente registrado, Recaudo (HOME-26) | Figma's three (product decision). Clientes opens the client picker, which links to Nuevo cliente. The badge counts pending expense requests of the cash + pending loan applications. |
| Activity title | "Movimientos" | "Actividad reciente" | "Actividad reciente" (legacy wording). |
| Activity search | Search icon | None | Left out (product decision): Home shows the last 5 lines only. |
| Activity lines | Icon, title, customer, amount, date | Last 5 of loans, payments, missed payments and cash movements (HOME-31..36) | Legacy content in Figma's "movement" row (`MovementRow`). Expense and withdrawal use the info tint, as in legacy (Figma draws an expense in red). No tap action, as in legacy. |
| Pull-to-refresh | — | 2 s refresh (HOME-29) | Not needed: the queries refresh when their tables change. |

### Notifications (`notifications`), spec `notifications.md`

Figma: `4860:20854`.

| Item | Figma | Spec | v2 |
| --- | --- | --- | --- |
| Layout | "Sin leer (N)" cards, then "Anteriores" rows | One list, unread highlighted with a dot (NOTIF-32) | Figma's two sections. |
| Icon | Per kind: rejected (red x), approved (green), device (blue phone), cash (register) | Bell for all | The office's verdict from `data.approved` (check / x); a bell for kinds without one (cash opened, device paired: the server sends no type for them). |
| Push tap | — | Opens the inbox, marks it read (NOTIF-24/25) | Same (product decision); after the password when locked (`pendingHref`). **With the cash closed the tap is dropped** at the password (product decision): legacy opened the inbox once the cash opened; v2 would otherwise have kept it and opened the inbox at a random later unlock. |
| Refresh | — | Inbox on every focus; bell on return to the foreground, if older than 30 s | Same: the inbox refetches on every focus, and the bell's list on return to the foreground when older than 30 s. |
| Item tap | — | Loan / application / expense requests (NOTIF-35..38) | Same routes (`/sales/[id]`, `/presales/[id]`, `/approvals`). |
| Loading / error | — | None; cached list shown, errors silent | Same; empty state "No tienes notificaciones" with a hint. |
| OneSignal start | — | At app start, permission on every launch (NOTIF-01/02) | Deferred: the SDK is loaded with a dynamic import and initialized in the first idle moment after the pairing token is read (paired or not); permission asked when entering the app. Android only for now (no iOS NSE / app group). |
| Approval code from the push | — | Autofilled on the payment screen (NOTIF-41) | Not needed: the code arrives by sync (`payment_approvals.code`). |
| Bell on Más | — | Hidden; version shown instead (NOTIF-31) | Shown, like every tab (version is in Acerca de). |

### Profile (`settings/profile`), spec `profile-settings.md`

| Item | Figma | Spec | v2 |
| --- | --- | --- | --- |
| Editing | Pencil buttons, photo change, editable form (`4919:13906`) | Read-only; edit screen unreachable (PROF-15) | Read-only (product decision): no pencils, no photo. |
| Photo | Photo with camera badge | Initials (PROF-08) | Initials in a large `Avatar`. |
| Fields | Documento, Celular, Correo | Nombre, Apellidos, Documento, Celular, Correo | Full name under the avatar (no 15-character cut) and the three fields in the card; "-" when empty. |
| Phone prefix | None | Hard-coded "(54) " (PROF-12) | Dropped (product decision): Argentina's code on any country's data. |
| Entry | Avatar in the header | Más → Mi perfil only (the header avatar didn't navigate) | Both: the header avatar now opens the profile. |

### Change password (`settings/change-pin`), spec `auth-pin.md`

| Item | Figma | Spec | v2 |
| --- | --- | --- | --- |
| Wording | "Cambiar contraseña" | "Modificar PIN de seguridad" | "Contraseña" (product decision). |
| Steps and rules | Current, then new + confirm | 4 digits each, match, not equal to the current one (AUTH-15..22) | Legacy rules. The current one is checked locally; the new one goes to `POST /devices/change-password`. The "same as current" error shows on the field instead of a toast. |
| Wrong current password | — | Toast (AUTH-18) | Error on the field. |
| Field look | Centered 4-slot code field | Masked number input | The app's masked input, inside Figma's card. |
| Verifying state | Card with a spinner (`4908:47685`) | — | Spinner on the button (the local check is instant). |
| Offline | — | Fails with the generic toast | The button is disabled with "requires connection". |
| Success | Toast "La contraseña se ha actualizado correctamente." | Back to the profile, no message (AUTH-25) | Toast, then back to the profile. |

### Close cash (`cash/close`), spec `cash.md`

Figma: page "Más", `5127:17387` (summary) and `5205:3010` (confirmation).

| Item | Figma | Spec | v2 |
| --- | --- | --- | --- |
| Presentation | Pushed screen with back header and dark bottom bar | Pushed screen | Pushed screen (was a form sheet with only the button), `ActionBar` with "Cerrar caja" and "Cancelar". |
| Header figures | Caja actual, Caja inicial | Same plus the current date/time | Figma's look plus the legacy date/time. |
| Progress cards | Porcentaje de recaudo (blue), Clientes visitados (yellow) | Same two bars (CASH-27/30) | Both, bars capped at 100 %. |
| Loans | Créditos totales, nuevos, renovados (count + amount) | Créditos nuevos "count - (amount)" (CASH-20) | Figma's split by `is_renewal`; amounts are the lent amount, as in legacy. |
| Collections | Recaudo total, Efectivo, Transacción electrónica, Extra | Same (CASH-24/25) | Legacy formulas: total = cash + electronic; Extra (loans outside the snapshot) is already inside them. |
| Movements | Ingresos totales / Egresos totales with one line per type | Ingresos, Gastos, Retiros totals (CASH-21) | Figma's breakdown: per movement type, with count; egresos = expenses + withdrawals. |
| Pending reviews | Missing | "Solicitudes de crédito por aprobar" and "Pre-egresos por aprobar" cards | Kept, as a "Pendientes de aprobación" card with both counts. |
| Blockers | — | One toast listing unvisited loans, pending expense requests and pending loan applications (CASH-31) | Restored: listed above the bar after a refused try; the list updates as items are resolved. |
| Confirmation | "Confirma que deseas cerrar la caja con un saldo de: $X" | "¿Seguro que quieres cerrar la caja? Caja actual: X" (CASH-35) | Legacy wording with `confirm()`. |
| Pending uploads | — | Waits up to 20 s for the upload queue (CASH-33) | Unchanged from earlier v2: refuses with "Hay cambios sin subir…" instead of waiting. Checked before the confirmation, as legacy (and again when closing). |
| Load error | — | Errors read as all zeros, closing allowed | Error state with "Reintentar" (product decision): no closing without the figures. |
| Success | — | Toast "Caja cerrada correctamente", back to the access screen | Toast, then "Cerrando la caja" until the closed cash syncs; the guard then shows the login with the cash-closed dialog. |
| Date/time | — | Current date/time | When the figures were last computed (as Home's card). |
| Pending loan applications | — | Any pending one of the unit, from any cash | Every pending one on the device, but the v2 stream only syncs the last cash's applications, so older ones no longer block closing. |

## Más (`(tabs)/more`), spec `profile-settings.md`

Figma: page "Más", section `5038:2671`: Más `5038:3307`, Ayuda `5038:4680`.

| Item | Figma | Spec | v2 |
| --- | --- | --- | --- |
| Header | "Más" + bell | Logo + app version instead of the bell (PROF-06) | `MainPageHeader` like the other tabs (title, bell, avatar). The version moved to Acerca de. |
| Profile card | Missing | Initials + name + "Mi perfil" (PROF-02/03) | Kept (product decision), first row of the menu. |
| Menu | Cerrar caja, Pendiente de aprobación, Ayuda, Acerca de | Cerrar caja, Solicitudes de crédito, Pre-egresos, Configuración (PROF-04) | Figma's rows plus Preferencias (legacy Configuración → Idioma, with v2's vibration switch). Applications and expense requests are the two tabs of Pendientes de aprobación. |
| Cerrar sesión | Blue button at the bottom | Commented out (no logout) | Full lock: back to the password, pairing kept. No confirmation. |
| Ayuda | Contáctanos, Preguntas frecuentes | Help screen unreachable, FAQ with a title only | Contáctanos opens the contact page (`CONTACT_URL`, still a placeholder). Preguntas frecuentes left out until there's content. |
| Acerca de | Missing frame | Current/latest version, fixed Android 7.0–12, placeholder support contacts (PROF-38/39) | Real data only (product decision): version + build, unit, device PIN. |
| Dev buttons | — | — | The placeholder's "Unpair" and "Change PIN" links are gone: unpair stays on the unlock screen (dev builds), change password is in the profile. |

## Preferencias (`/settings/preferences`)

| Item | Figma | Spec | v2 |
| --- | --- | --- | --- |
| Screen | Missing (the "Configuración" frames are Ayuda and Preguntas frecuentes) | Language screen (`profile-settings.md`) | The language screen is renamed Preferencias: language options, then a "Vibración" switch in the same card style. |
| Vibration switch | Missing | Missing | Native `@expo/ui` `Switch`. The whole row is the accessible switch, because the native control has no accessibility label. On by default. |

## Shared components added (Sales, Collections)

`SellCard` / `SellCardHeader`, `DataRow`, `ProgressBar`, `Chip`, `Checkbox` (Figma `item-checkbox`, the Collections filters), `StepperInput` / `FormStepperInput`, `ActionBarSteps`; `IconState` gained `info` / `warning` tones and `size="sm"` (Figma semaphore chips); `MovementCard` gained an expandable `details` slot (history rows); `Button` gained `flex` for two buttons sharing a card row. Icons added: `price_change`, `finance_mode`, `calendar_clock`, `event_note`, `event_upcoming`, `event_available`, `event_busy`, `article_person`, `remove`.

## Shared components added (Home, profile)

`MovementRow` (Figma "movement": compact read-only activity line), `CardMenu` (Figma "Card menu": outlined row that opens a screen), `Shortcut` gained `badge`, `ProgressBar` gained `tone` (blue, yellow), `Avatar` gained `size="lg"`. Icons added: `shopping_cart` (unit tag), `mobile_info` (Acerca de), `turn_left` (Cerrar sesión).

## Tokens added

- `colors.chart.*`: series of Home's cash card. The purple ("Caja inicial", `#6c3fac`) has no Figma variable, so it's `palette.purple[700]`.
- `colors.surface.muted` (Primitive gray 400): Home's unit tag.
- `sizes.avatar.lg` (80): profile header.

- `colors.surface.page` (`#ffffff`): the login frames use plain white with no variable, and the unit card (`surface.white`, `#f9fafa`) has to stand out against it.
