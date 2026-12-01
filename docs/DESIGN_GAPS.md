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

## Tokens added

- `colors.surface.page` (`#ffffff`): the login frames use plain white with no variable, and the unit card (`surface.white`, `#f9fafa`) has to stand out against it.
