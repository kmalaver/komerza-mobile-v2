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

### Preferences and haptics (2026-12-01)

- **Preferencias** (`/settings/preferences`, was `/settings/language`): app language, plus a "Vibración" switch. Both are saved on the device and apply right away.
- **Haptics:** every haptic goes through `haptics` in `src/shared/haptics.ts`, which respects the switch (on by default). ESLint blocks importing `expo-haptics` anywhere else.
- Success, warning and error haptics on actions: open/close cash, pairing check, delete movement, photo problems, saving without photos. Forms and unlock already had them.

## Missing

### Needs a decision

- **Cancelling an expense request:** Figma has "Cancelar solicitud", but the API only accepts inserts on `pre_movements`. Needs an endpoint (or an allowed DELETE while pending).

- **Contact URL:** `CONTACT_URL` in `src/config/app-info.ts` is a placeholder (`https://komerza.co`).
- **Unpair:** the server keeps a device paired until the web app unlinks it, and there's no unpair endpoint. The dev unpair link only unpairs locally (tapping "Validar vinculación" pairs again). Do users get a manual unpair? It needs a backend endpoint.
- **Password vs PIN:** login says "Contraseña", settings says "PIN de seguridad". Pick one term.
- **Closing the cash yourself:** after "Cerrar caja", the user lands on the login with the "Lo sentimos" dialog. Should it lock instead, with no dialog (legacy behavior)?

### To do

- **Operations on a device.** Needs a new dev build: `expo-image-picker` and `expo-image-manipulator` are native. Check camera and library permissions, photos uploading (and showing from `mediaUrl` after the local copy is gone), the expense limits, and airplane mode.
- **Deploy the PowerSync config** with `country_id` on `movement_types` (komerza-api `.server/powersync/config/sync-config.yaml`). Until then movement types aren't filtered by country.
- **`pre_movement_review` notification:** route to `/approvals` once notifications exist (NOTIF-38).
- **WebP on iOS:** check on a device that photos save as WebP (the Expo docs don't confirm WebP encoding on iOS).
- **Pre ventas tab** of Pendientes de aprobación: waits for presales.
- **More tab:** still a placeholder. "Pendientes de aprobación" is a plain link there for now.

- **Check every entry screen on a device.** It needs a new dev build (`pnpm android`): the installed one lacks `react-native-svg` and `expo-navigation-bar`.
- **Clean up on new pairing:** `pair()` doesn't wipe local data when a new pairing starts (legacy did, PAIR-17). If the app dies during unpair, old data could remain.
- **Toasts:** the toast component (Figma `notificacion`) isn't built. Errors show inline for now.
- **Change PIN screen:** still a placeholder (`settings/change-pin`).
- **Missing Figma frames:** the "Abrir caja" dialog, the lock overlay and the download screen have none. They were built in the login style; design should review.
- **expo-doctor:** reports duplicate dependencies and 6 outdated packages. These failures existed before this work.
