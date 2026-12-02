# Design gaps

Where Figma ("Komerza New") and the legacy specs (`docs/features/`) disagree or one of them is missing something, and what v2 does about it. One section per screen. Items marked **Needs decision** wait for the product/design owner.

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
| Password terminology | "Contraseña" | "Contraseña" at login, "PIN de seguridad" in settings | Kept "Contraseña". **Needs decision:** one term for both (AUTH open question). |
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
| Header | Title, bell and avatar ("FR") | Header | Module name with the same notifications and profile buttons as Home (`MainPageHeader`). Neither button opens a screen yet. |
| Overview card | "Ingresos de hoy" (only on two of the three dashboard frames) | — | Left out (product decision), like the first dashboard frame. |
| Category filter | Single-select tabs: Todos / Ingresos / Retiros / Gastos | Multi-select chips with counts; `sale` chip when > 0 (OPS-05/06) | Tabs, as in Figma. No counts. `sale` movements with a type show as Gasto (OPS-08) under Todos and Gastos. |
| Search | Field, no behavior shown | 800 ms debounce (OPS-03) | Filters while typing, with no debounce (local data). Ignores accents and case. Matches type, comments, amount and category label (OPS-04 without id or direction). |
| Card date | "30 de marzo" | Date and time | Date in the app language (`formatDate`). |
| Loading / empty / error | Missing | Spinner; "No hay movimientos"; errors shown as empty | Spinner; empty state with a hint; "no results" for a search; load error with "Reintentar". |
| Offline | — | Fully local | Nothing to show: everything reads and writes locally. |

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
| Screen | "Pendientes de aprobación" with tabs Pre ventas / Pre egresos | "Pre-egresos" list (OPS-38) | Figma's screen. The Pre ventas tab ("Solicitudes de crédito") is an empty state until presales are built. |
| Card | Red down arrow for Gasto | Same card as operations | Same icon per category as the Operations tab. Status tag replaces the date. |
| Detail sheet | Status tag; "Cancelar solicitud" button | Read-only, reject reason when rejected (OPS-39) | Read-only, with the reject reason. **No "Cancelar solicitud":** the API accepts only inserts on `pre_movements`. **Needs decision:** an API endpoint if cancelling is wanted. |
| Status labels | "Pendiente" | Pendiente / Aprobado / Rechazado | Glossary: Pendiente / Aprobada / Rechazada. |
| Empty / loading / error | Missing | Blank list | Same states as the Operations tab. |

## Preferencias (`/settings/preferences`)

| Item | Figma | Spec | v2 |
| --- | --- | --- | --- |
| Screen | Missing (the "Configuración" frames are Ayuda and Preguntas frecuentes) | Language screen (`profile-settings.md`) | The language screen is renamed Preferencias: language options, then a "Vibración" switch in the same card style. |
| Vibration switch | Missing | Missing | Native `@expo/ui` `Switch`. The whole row is the accessible switch, because the native control has no accessibility label. On by default. |

## Tokens added

- `colors.surface.page` (`#ffffff`): the login frames use plain white with no variable, and the unit card (`surface.white`, `#f9fafa`) has to stand out against it.
