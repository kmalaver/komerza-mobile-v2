# App shell

## 1. Purpose

Starts the app: splash, fonts, language, push SDK, sync engine and providers. It routes between three states: unpaired, paired but locked or no cash, and operating (tabs). It also owns global UI primitives (toast, modal, bottom sheet, loading screens), the tab bar, i18n and money formatting.

## 2. Legacy files

- src/app/\_layout.tsx
- src/app/(main)/\_layout.tsx
- src/app/(main)/(tabs)/\_layout.tsx
- src/app/(main)/(more)/\_layout.tsx, src/app/(main)/(sales)/\_layout.tsx, src/app/(main)/(collection)/\_layout.tsx, src/app/(main)/(operations)/\_layout.tsx
- src/app/(main)/(more)/language.tsx
- src/components/CustomTabBar/index.tsx, src/components/CustomTabBar/styled.ts
- src/constants/tabBar.tsx, src/types/tabs.d.ts
- src/components/Toast/index.tsx, src/types/toast.d.ts
- src/components/Modal/index.tsx, src/types/modal.d.ts
- src/components/BottomSheet/index.tsx
- src/components/Spinner/index.tsx, src/components/LoadingScreen/index.tsx, src/components/Loader/index.tsx
- src/components/Header/index.tsx, src/components/Profile/index.tsx
- src/components/LanguagePicker/index.tsx
- src/contexts/PowersyncContext.tsx, src/contexts/CashContext.tsx, src/contexts/NotificationsContext.tsx (global push wiring only)
- src/lib/notifications/pendingRoute.ts
- src/lib/powersync/system.ts, src/lib/powersync/connector.ts
- src/i18n/index.ts, languages.ts, resources.ts, useLanguage.ts, money.ts, countries.ts, labels.ts
- src/locales/{es,en,pt-BR}/_.json, locales-native/_.json
- src/utils/functions.ts (formatterCurrency, formatterLongDate, formatterDateTime, formatterShortDate)
- src/constants/config.ts
- config/variants.js, app.config.ts, app.json, eas.json, .env.staging, .env.prod
- docs/i18n/CONVENTIONS.md

## 3. Screens

### Splash (native)

- Shown from launch until fonts are loaded and the saved language is applied. Then it hides.
- No error state. A font failure leaves the splash up forever (see issues).

### Pairing-gate spinner

- Full-screen spinner while the stored device PIN and token are read on start.

### Sync loading screen (all routes under `/(main)`)

- Spinner. After 1 s it adds the title "Descargando datos", the subtitle "Sincronizando la información de la unidad" and a cosmetic progress bar that creeps up to about 80%.
- Shown until the sync engine has initialized (and finished a first full sync when required, see flows).
- Errors: none shown. It stays on screen forever if init fails.

### Tabs (`/(main)/(tabs)`)

- Bottom bar with 5 tabs in this order: Inicio (`home`), Créditos (`sales`), Recaudo (`collections`), Operaciones (`operations`), Más (`more`).
- The bar is 80 high with icon and caption. The focused tab gets a black rounded pill behind the icon and a bold, primary-colored caption.
- Native tab labels are hidden. Titles come from the `nav` i18n namespace.
- Guard: if no open cash exists locally, the user is redirected to `/(main)` (the access screen).

### Header (used in tab screens)

- App logo on the left. On the right: a bell (active variant when there are unread notifications) that opens `/(main)/(more)/notifications`, and an avatar with the advisor's initials.
- On the "more" tab it shows "Versión X" instead of the bell and avatar.

### Language screen (`/(main)/(more)/language`) and language button (pairing screen)

- Radio list: "Idioma del teléfono" (with a hint naming the detected language), Español 🇨🇴, English 🇺🇸, Português (Brasil) 🇧🇷.
- Selecting an option applies it immediately. The button variant opens it as a bottom modal and closes it after a selection.

### Global primitives

- Toast: slides in from the top, stays 2 s, fades out in 0.3 s. Types: success, error, warning, info, each with its own icon and colors. Each screen renders its own toast instance.
- Modal: fade-in dialog with a × close button, title, optional description, optional children and an action row. The first action is primary unless a variant is set. It closes on backdrop tap and on hardware back.
- Bottom-sheet select: modal sheet with snap points 20/40/60/80/100%, opening at 40%. It shows a title header and a list of options, and tapping an option calls the select handler.

## 4. Flows

### F1 Cold start

1. The splash stays up and translations initialize with the phone language (es, en or pt-BR; otherwise es).
2. Fonts load. The saved language preference is applied. Then the splash hides.
3. The push SDK initializes with the env app ID. Notification permission is requested on every start. A foreground display handler is registered.
4. The pairing provider reads or creates the device PIN and checks for a stored device token.
5. Router: no token → `/(pair)`. Token → `/(main)`.
6. `/(main)`: the sync engine connects. If this token has not completed a sync today, it waits for the first full sync. Meanwhile the loading screen shows.
7. Once ready, the stack opens on `index` (access screen, see auth-pin and home). After the password and cash check: `router.replace('/(main)/(tabs)/home')`.

### F2 Automatic unpair from the server

1. A local listener watches the `units` table. When `device_synced` goes from 1 to 0 during the session, the pairing is reset.
2. When the sync token endpoint answers `code: "invalid_token"`, the stored token and unit are removed and the pairing is reset.
3. When the pairing is reset, the guards redirect to `/(pair)`.

### F3 Cash closes while operating

1. The local `unit_cash` watcher sees no open cash, so `opened` becomes false.
2. The tabs layout redirects to `/(main)` (access screen).

### F4 Notification tap

1. The push click handler stores the pending route `{pathname: '/(main)/(more)/notifications'}` and adds the item to the inbox as read.
2. When the tabs layout is mounted and the cash is open, it consumes the pending route and runs `router.push(route)`. It also subscribes to later pending routes.
3. Tapping an inbox item maps its data `type` to a route: `payment_approval_review` → sale_details `{saleID}`; `presale_review` (approved with sale_id) → sale_details, otherwise presale_details `{saleID: presale_id}`; `pre_movement_review` → pre_discharges.

### F5 Change language

1. From the language screen or the pairing language button, select an option.
2. "system" removes the stored preference and applies the phone language. A specific language is stored and applied.
3. Listeners run: date and number formatter caches are cleared, and the push SDK language is set (es, en or pt).

## 5. Spec items

- SHELL-01: The splash stays visible until both the fonts and the saved language preference are ready. It hides only then. (src/app/\_layout.tsx:26, 61-65, 93)
- SHELL-02: Nothing renders before the fonts and language are ready. (src/app/\_layout.tsx:93)
- SHELL-03: The language at boot is the stored `@app_language` if valid, else the first supported phone locale, else `es`. (src/i18n/index.ts:19-29, 82-86)
- SHELL-04: Language tags normalize by prefix: `es*`→es, `en*`→en, `pt*` (including pt-PT)→pt-BR. Anything else is unsupported. Underscores are treated as hyphens. (src/i18n/languages.ts:27-34)
- SHELL-05: Missing translation keys fall back to Spanish. (src/i18n/index.ts:34)
- SHELL-06: Choosing "system" deletes `@app_language` and applies the phone language. Choosing a language stores it. Both take effect immediately without a restart. (src/i18n/index.ts:89-93)
- SHELL-07: The language preference survives unpairing (it is never cleared). (src/i18n/languages.ts:6-7)
- SHELL-08: On every language change, the push SDK language is set to `es`, `en` or `pt`. (src/i18n/index.ts:51-60; src/i18n/languages.ts:20-24)
- SHELL-09: Dates and plain numbers use the language locale (es→es-CO, en→en-US, pt-BR→pt-BR). (src/i18n/languages.ts:20-24; src/utils/functions.ts:29-36)
- SHELL-10: Money uses the unit's country, not the language: the currency and locale come from `units.country_id` through the static country map. An unknown or missing id gives COP/es-CO. (src/i18n/money.ts:82-87; src/i18n/countries.ts)
- SHELL-11: The money locale is `es-<ISO2>` for Spanish-speaking countries, BR→pt-BR, PT→pt-PT, US→en-US, and es-CO otherwise. (src/i18n/money.ts:21-31)
- SHELL-12: Money format is "<symbol> <number>". Whole values show no decimals and fractional values show 2. PYG and CLP never show decimals. The symbol map: COP/MXN/ARS/CLP/USD/UYU "$", BOB "Bs", BRL "R$", PYG "₲", PEN "S/", EUR "€", anything else "$". (src/utils/functions.ts:44-60; src/i18n/money.ts:34-59)
- SHELL-13: The money convention resets to COP/es-CO on unpair. (src/i18n/money.ts:90-92; src/contexts/PairingContext.tsx:114)
- SHELL-14: The money country refreshes whenever the local unit row changes, including a country change arriving through sync. (src/app/(main)/\_layout.tsx:63-66; src/lib/queries/units.ts:14)
- SHELL-15: Every API request carries `Accept-Language: <es|en|pt-BR>` with the current app language. (src/services/instance.ts:22-23)
- SHELL-16: Unpaired devices are redirected from any `/(main)` route to `/(pair)`. (src/app/(main)/\_layout.tsx:25-28, 79-81)
- SHELL-17: Under `/(main)`, nothing renders until the sync engine is initialized. The loading screen shows instead. (src/contexts/PowersyncContext.tsx:43-50)
- SHELL-18: Sync init waits for a complete first sync only when the stored marker `lastConnected` differs from `<token>-<local date string>`. After it succeeds, the marker is stored, so later launches the same day skip the wait. (src/lib/powersync/system.ts:67-75)
- SHELL-19: When the pairing becomes false, the sync engine disconnects and the local DB is cleared. (src/contexts/PowersyncContext.tsx:34-38; src/lib/powersync/system.ts:82-84)
- SHELL-20: The loading screen shows its title, subtitle and progress bar only after 1000 ms. Before that, only the spinner shows. (src/components/LoadingScreen/index.tsx:7, 26-32, 72)
- SHELL-21: The `/(main)` stack's initial route is `index` (access screen). Headers are hidden on every stack. (src/app/(main)/\_layout.tsx:36-45)
- SHELL-22: The tabs are home, sales, collections, operations, more, in that order, with localized titles. (src/constants/tabBar.tsx:30-65)
- SHELL-23: A focused tab shows a highlighted icon background and a bold caption in primary text color. An unfocused tab shows a secondary-color caption and icon. (src/components/CustomTabBar/index.tsx:18-31; src/constants/tabBar.tsx:11-27)
- SHELL-24: The tabs render only while a local open cash exists. Otherwise the user is redirected to `/(main)`. (src/app/(main)/(tabs)/\_layout.tsx:34-36)
- SHELL-25: "Open cash" locally means the newest `unit_cash` row (ordered by id DESC) has a null `closed_at`. With no rows, the cash counts as closed. (src/contexts/CashContext.tsx:14-21)
- SHELL-26: Before the first local read, the cash state defaults to open. (src/contexts/CashContext.tsx:11)
- SHELL-27: A pending notification route is consumed exactly once, and only after the tabs mount with an open cash. Routes queued later while the tabs are mounted are consumed immediately. (src/app/(main)/(tabs)/\_layout.tsx:24-32; src/lib/notifications/pendingRoute.ts:34-50)
- SHELL-28: Notification data maps to routes: `payment_approval_review` needs `sale_id` (otherwise no route). `presale_review` goes to the sale if `approved && sale_id`, else to the presale if `presale_id`, else no route. `pre_movement_review` goes to pre_discharges. Any other type gives no route. (src/lib/notifications/pendingRoute.ts:15-32)
- SHELL-29: A push tap always queues the notifications inbox route, adds the push to the inbox if it is missing and marks it read. (src/contexts/NotificationsContext.tsx:217-232)
- SHELL-30: The push SDK is initialized with the env app ID on every launch, and the OS notification permission is requested on every launch. (src/app/\_layout.tsx:68-75)
- SHELL-31: Pushes received in the foreground are displayed as system notifications (not suppressed). (src/app/\_layout.tsx:78-85)
- SHELL-32: The push external user ID is the device PIN, set as soon as the PIN is known. (src/contexts/PairingContext.tsx:92-96)
- SHELL-33: The header bell shows the "active" variant when unread notifications > 0, and tapping it pushes the notifications inbox. (src/components/Header/index.tsx:28-45)
- SHELL-34: The header avatar shows the advisor's first-name initial and first-last-name initial, falling back to "K" and "M". It renders nothing while loading. (src/components/Profile/index.tsx:19-26)
- SHELL-35: On the "more" tab, the header replaces the bell and avatar with "Versión {APP_VERSION}". (src/components/Header/index.tsx:39-46)
- SHELL-36: APP_VERSION resolves to `EXPO_PUBLIC_VERSION`, else the app config version, else "1.0.0". (src/constants/config.ts:3)
- SHELL-37: A toast appears when `isOpen` becomes true, is visible about 2.3 s, then fades in 300 ms and sets `isOpen=false`. (src/components/Toast/index.tsx:27-53)
- SHELL-38: Toast types are exactly `success | error | warning | info`, each with a matching icon and text color. (src/types/toast.d.ts:1-5; src/components/Toast/index.tsx:58-69)
- SHELL-39: A modal closes on backdrop tap, the × button and hardware back. All three call `onClose`. (src/components/Modal/index.tsx:19-41)
- SHELL-40: Modal actions render in order. With no explicit variant, the first is primary and the rest secondary. An action can be disabled. (src/components/Modal/index.tsx:45-56)
- SHELL-41: The bottom-sheet select opens at the 40% snap point (snaps 20/40/60/80/100%), shows the title as its list header and calls the select handler with the tapped option. (src/components/BottomSheet/index.tsx:25-47)
- SHELL-42: The language list shows "system" first, then es, en, pt-BR, each with a flag and native name. The selected option shows a check. (src/components/LanguagePicker/index.tsx:17, 31-61)
- SHELL-43: The language button shows the current language's flag and native name, opens the picker in a modal and closes after a selection. (src/components/LanguagePicker/index.tsx:67-96)
- SHELL-44: Query defaults: refetch on mount, refetch on app focus, 1 retry. App focus is driven by the app becoming `active` (except on web). (src/app/\_layout.tsx:28-42, 88-91)
- SHELL-45: Build variants: `staging` (name "Komerza Staging", id suffix `.staging`, scheme `komerzaapp-staging`) and `prod` ("Komerza", no suffix, scheme `komerzaapp`). The default is staging, and an unknown variant fails the build. (config/variants.js:10-38)
- SHELL-46: Each variant gets its runtime endpoints (API URL, file bucket URL, push app ID) from its env file. Nothing else changes at runtime between variants. (app.config.ts:7-35; .env.staging; .env.prod; src/services/instance.ts:11)
- SHELL-47: The orientation is portrait only. (app.json orientation)

## 6. Data

- Local tables read: `units` (device_synced, country_id; watched), `unit_cash` (closed_at; watched, newest by id), `sales_advisors` (initials).
- API:
  - `POST {API}/powersync/token` body `{token, app_version, locale}`, headers `Content-Type: application/json`, `Accept-Language`. Response `{power_sync_url, power_sync_token}`. Error body `{code: "invalid_token"}` → unpair.
  - `POST {API}/powersync/upload-data` header `X-PowerSync-Token`, body `{batch: [{op, table, id, data}]}`. A response `{error?}` is only logged.
  - `GET /devices/notifications?after=<id>` (inbox; owned by notifications).
- Query keys: `["device_notifications"]` (global provider), `["advisor"]` (header avatar).
- AsyncStorage: `@app_language`, `lastConnected` (`<token>-<Date.toDateString()>`), `@notifications_inbox`, `@notifications_read_ids`, `@notifications_cursor` (cleared on unpair), plus the pairing keys (see pairing).

## 7. Offline / connectivity behavior

- Each launch after the first of the day for the same token works fully offline, because the sync engine connects in the background.
- The first launch of a calendar day needs a completed first sync, and offline it blocks forever on the loading screen.
- The access screen and tabs rely on local data. Only the cash check at login prefers the server (see home).
- The notification inbox renders from the local cache when offline.

## 8. Native / Expo touchpoints

expo-splash-screen (white background, contain image), expo-font (legacy custom fonts; v2 uses the system font only), expo-localization (phone locales), OneSignal (init, permission, foreground display, click, login with device PIN, language), AppState (query focus), react-native-gesture-handler root, safe area root, edge-to-edge on Android, expo-router typed routes, app schemes per variant, localized native permission strings (`locales-native`).

## 9. Open questions

- Should v2 keep the "first sync per day" requirement, and if so with a timeout or offline bypass?
- Should every `/(main)` route (not only the tabs) require the unlocked and open-cash state (deep-link hardening)?
- Is a global error boundary with crash reporting expected?
- Should notification permission be requested only after pairing?
- Is the dark navigation theme intentional? The UI is light-only.
- Should toasts be global (survive navigation) instead of per screen?
