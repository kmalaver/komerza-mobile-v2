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

## Missing

### Needs a decision

- **Contact URL:** `CONTACT_URL` in `src/config/app-info.ts` is a placeholder (`https://komerza.co`).
- **Unpair:** the server keeps a device paired until the web app unlinks it, and there's no unpair endpoint. The dev unpair link only unpairs locally (tapping "Validar vinculación" pairs again). Do users get a manual unpair? It needs a backend endpoint.
- **Password vs PIN:** login says "Contraseña", settings says "PIN de seguridad". Pick one term.
- **Closing the cash yourself:** after "Cerrar caja", the user lands on the login with the "Lo sentimos" dialog. Should it lock instead, with no dialog (legacy behavior)?

### To do

- **Check every entry screen on a device.** It needs a new dev build (`pnpm android`): the installed one lacks `react-native-svg` and `expo-navigation-bar`.
- **Clean up on new pairing:** `pair()` doesn't wipe local data when a new pairing starts (legacy did, PAIR-17). If the app dies during unpair, old data could remain.
- **Toasts:** the toast component (Figma `notificacion`) isn't built. Errors show inline for now.
- **Change PIN screen:** still a placeholder (`settings/change-pin`).
- **Missing Figma frames:** the "Abrir caja" dialog, the lock overlay and the download screen have none. They were built in the login style; design should review.
- **expo-doctor:** reports duplicate dependencies and 6 outdated packages. These failures existed before this work.
