# Legacy app issues

Issues found in the legacy app (`komerza-mobile/`) while writing the v2 feature specs. They were collected by six review passes and merged here; true duplicates were combined into one entry with all citations. Use this list to decide, per issue, whether v2 fixes it or copies the legacy behavior.

- Every issue starts as `Status: Unclear` until the owner reviews it.
- Allowed statuses after review:
  - **Confirmed-bug**: fix in v2.
  - **Keep**: intended behavior; replicate in v2.
  - **Won't-fix**: not worth addressing.
  - **Unclear**: still needs a decision.
- All `Legacy:` paths are relative to `komerza-mobile/`.
- IDs (`LI-NNN`) are stable references; they follow the feature order below.
- Cross-cutting issues sit under the most relevant feature, and list the others in "Also affects".

## Summary

| Feature | Count | By type |
|---|---:|---|
| app-shell | 10 | Bug 4, UX 5, Security 1 |
| pairing | 18 | Bug 5, UX 4, Data 6, Security 2, Perf 1 |
| auth-pin | 10 | Bug 3, UX 3, Data 1, Security 3 |
| home | 13 | Bug 4, UX 5, Data 2, Security 1, Perf 1 |
| sales | 31 | Bug 11, UX 9, Data 9, Perf 2 |
| pre-sales | 10 | Bug 3, UX 5, Data 2 |
| customers | 36 | Bug 9, UX 14, Data 9, Security 1, Perf 3 |
| identity-verification | 15 | Bug 3, UX 5, Data 2, Security 4, Perf 1 |
| collections | 26 | Bug 4, UX 10, Data 6, Security 4, Perf 2 |
| operations | 15 | Bug 4, UX 8, Data 3 |
| cash | 10 | Bug 4, UX 4, Data 2 |
| geolocation | 10 | Bug 2, UX 5, Data 2, Security 1 |
| notifications | 9 | Bug 3, UX 4, Security 2 |
| profile-settings | 12 | Bug 4, UX 5, Data 3 |
| offline-sync | 20 | Bug 6, UX 6, Data 4, Security 2, Perf 2 |
| native/build | 6 | Bug 4, UX 1, Security 1 |
| **Total** | **251** | Bug 73, UX 93, Data 51, Security 22, Perf 12 |

## app-shell

### LI-001 — Splash screen never hides if a font fails to load
- **Feature:** app-shell
- **Type:** Bug
- **Legacy:** `src/app/_layout.tsx:48-52, 61-65, 93`
- **Status:** Unclear

The `useFonts` error result is ignored. `hideAsync` and rendering wait on `loaded` only, so a font load error leaves the app stuck on the splash with no way out.

### LI-002 — Deep links reach any route and skip the password and cash gates
- **Feature:** app-shell (Also affects: auth-pin, cash)
- **Type:** Security
- **Legacy:** `src/app/(main)/_layout.tsx:36-45`, `src/app/(main)/(tabs)/_layout.tsx:34-36`, `app.config.ts:14`, `android/app/src/main/AndroidManifest.xml:36-41`, `src/app` (no `+native-intent`)
- **Status:** Unclear

The password check only happens on `(main)/index`; the (sales), (collection), (operations) and (more) stacks have no "unlocked" or "cash open" guard. Expo Router maps any `komerzaapp://` / `komerzaapp-staging://` path to a screen, so external apps or typed routes can open internal screens (e.g. create_sale, close_cash) with arbitrary params without the password. The only gates are the pairing and cash redirects.

### LI-003 — No error boundary anywhere
- **Feature:** app-shell
- **Type:** UX
- **Legacy:** `src/app/_layout.tsx:95-110` (no ErrorBoundary export in any route)
- **Status:** Unclear

A render error in any screen takes the whole app down to a blank or red screen. There is no fallback UI, retry or crash reporting.

### LI-004 — Navigation theme forced dark while the app is light and userInterfaceStyle is automatic
- **Feature:** app-shell
- **Type:** UX
- **Legacy:** `src/app/_layout.tsx:47, 99, 101`, `app.json:76` (userInterfaceStyle "automatic")
- **Status:** Unclear

`DarkTheme` and a dark status bar are always used while screens use light colors; `useColorScheme` is read but unused. On devices in dark mode, navigation-provided and native surfaces (date picker, alerts) render dark behind or around the light UI.

### LI-005 — API base URL and OneSignal app ID ignore the configured fallbacks and are read inconsistently
- **Feature:** app-shell (Also affects: notifications, offline-sync)
- **Type:** Bug
- **Legacy:** `src/constants/config.ts:4-6`, `src/services/instance.ts:11`, `src/app/_layout.tsx:70`, `src/lib/powersync/system.ts:62`, `src/lib/powersync/connector.ts:24, 83`, `app.json:21`
- **Status:** Unclear

`constants/config` defines fallbacks for the API URL and `ONESIGNAL_APP_ID` (and `extra.oneSignalAppId` exists), but nothing uses them; axios, the connector and OneSignal read raw env vars. A missing env produces `undefined` base URLs and `OneSignal.initialize(undefined)`. Inside the connector, the token request uses `process.env.EXPO_PUBLIC_API_URL` while upload uses the injected `apiUrl`.

### LI-006 — "Phone language" preference not re-evaluated while the app runs
- **Feature:** app-shell (Also affects: profile-settings)
- **Type:** UX
- **Legacy:** `src/i18n/index.ts:82-86`
- **Status:** Unclear

With the "system" preference, changing the phone language while the app is alive has no effect until a cold start.

### LI-007 — Toast does not re-show a new message while one is visible
- **Feature:** app-shell
- **Type:** Bug
- **Legacy:** `src/components/Toast/index.tsx:46-53`
- **Status:** Unclear

The animation effect depends only on `isOpen`; setting a new toast while one is open does not restart the timer, so the new message inherits the old fade-out. Toasts are per-screen and vanish on navigation.

### LI-008 — Modal closes when tapping inside its body
- **Feature:** app-shell
- **Type:** Bug
- **Legacy:** `src/components/Modal/index.tsx:32-33`
- **Status:** Unclear

The container uses `pointerEvents="box-none"` inside the overlay pressable, so taps on empty areas of the card fall through and close the modal. Every modal is dismissible by backdrop tap, including decisions that should be explicit.

### LI-009 — Bottom-sheet select does not mark the selected option
- **Feature:** app-shell
- **Type:** UX
- **Legacy:** `src/components/BottomSheet/index.tsx:25-29`
- **Status:** Unclear

`selectedValue` is accepted and listed in deps but never rendered, so the current choice is not highlighted.

### LI-010 — Spinner flashes between splash and loading screen
- **Feature:** app-shell (Also affects: pairing)
- **Type:** UX
- **Legacy:** `src/contexts/PairingContext.tsx:125`, `src/app/_layout.tsx:61-65`
- **Status:** Unclear

The splash hides once fonts and language are ready, then the pairing provider shows a Spinner while it reads AsyncStorage and hashes the PIN, then the sync loading screen follows (splash → spinner → loading screen → access screen).

## pairing

### LI-011 — Unpair, re-pair and device_synced=0 wipe unsynced local data without warning
- **Feature:** pairing (Also affects: offline-sync, sales, collections, cash)
- **Type:** Data
- **Legacy:** `src/contexts/PairingContext.tsx:98-122`, `src/app/(main)/_layout.tsx:67-70`, `src/lib/powersync/system.ts:82-84`
- **Status:** Unclear

`disconnectAndClear` runs on pair, resetPairing, invalid token and when `device_synced` flips to 0, dropping the local DB including the pending upload queue and queued attachments (files left orphaned on disk). Automatic triggers (401 on cash, invalid_token, device_synced=0) do not check for pending CRUD first, so offline sales and payments can be lost silently. The locale string warns about this only for the (dead) manual unpair.

### LI-012 — Pairing clears the local DB before saving the token
- **Feature:** pairing
- **Type:** Data
- **Legacy:** `src/contexts/PairingContext.tsx:98-109`
- **Status:** Unclear

`pair()` always wipes the DB. Harmless on a fresh device, but it also runs when re-pairing after an automatic unpair and wipes leftovers silently. If disconnect throws, it is only logged.

### LI-013 — Server-side unpair is missed on a cold start
- **Feature:** pairing
- **Type:** Bug
- **Legacy:** `src/app/(main)/_layout.tsx:54-72`
- **Status:** Unclear

The automatic unpair fires only on a 1→0 transition of `units.device_synced` seen in one process (module-level `wasPaired`). If the device was unpaired while the app was closed, the first value read is 0 and nothing happens; the device keeps working on stale data until a 401 or invalid_token arrives.

### LI-014 — HTTP client has no global 401/403 handling
- **Feature:** pairing
- **Type:** Security
- **Legacy:** `src/services/instance.ts:17-30`, `src/hooks/useCash.ts:57-59`
- **Status:** Unclear

Only the current-cash query maps a 401 to "unauthorized". Every other API call failing with 401 shows a generic error and the revoked device keeps running. No response interceptor and no token refresh (the device token is long-lived).

### LI-015 — Pairing instructions mention entering a PIN, but there is no input
- **Feature:** pairing
- **Type:** UX
- **Legacy:** `src/app/(pair)/index.tsx:96`, `src/locales/es/pair.json` ("instructions")
- **Status:** Unclear

The copy says to link the device "ingresando tu PIN", but the screen only shows the device PIN and a "Validar vinculación" button.

### LI-016 — No automatic polling for pairing approval
- **Feature:** pairing
- **Type:** UX
- **Legacy:** `src/app/(pair)/index.tsx:41-55`
- **Status:** Unclear

After the admin approves, the user must tap "Validar" manually; early taps show a "not paired yet" warning. No polling or push-triggered check.

### LI-017 — Pair-request is re-sent every time the app regains focus
- **Feature:** pairing
- **Type:** Perf
- **Legacy:** `src/app/(pair)/index.tsx:57-71`, `src/app/_layout.tsx:28-42`
- **Status:** Unclear

The registration is a query with global refetchOnWindowFocus/refetchOnMount defaults, so `POST /devices/pair-request` repeats on every foreground of the pairing screen. The backend must make it idempotent.

### LI-018 — Device PIN shown with 8 characters, but 16 are sent
- **Feature:** pairing
- **Type:** Data
- **Legacy:** `src/contexts/PairingContext.tsx:65`, `src/app/(pair)/index.tsx:113`, `src/app/(main)/index.tsx:198`
- **Status:** Unclear

The admin sees an 8-character code while the API receives 16 characters; matching must rely on a server-side prefix, risking collisions and confusion.

### LI-019 — Device PIN stability differs by platform; iOS PIN changes on reinstall
- **Feature:** pairing
- **Type:** Data
- **Legacy:** `src/contexts/PairingContext.tsx:38-70`
- **Status:** Unclear

Android derives the PIN from ANDROID_ID (survives reinstall with the same signing key). iOS uses a random UUID in AsyncStorage, wiped on uninstall, so a reinstall forces a re-pair and orphans the old device record. The cache check `length > 8` is arbitrary, and the hash includes `Device.deviceName`, so renaming the phone and clearing storage changes the PIN.

### LI-020 — Pair-status response is not validated
- **Feature:** pairing
- **Type:** Bug
- **Legacy:** `src/app/(pair)/index.tsx:44-47`
- **Status:** Unclear

If `is_paired` is true but `token` is missing or empty, `pair()` stores "undefined" or an empty token and marks the device paired; sync later fails with confusing errors.

### LI-021 — Device PIN init failure leaves the pairing screen stuck on "Registrando..."
- **Feature:** pairing
- **Type:** Bug
- **Legacy:** `src/contexts/PairingContext.tsx:72-89`, `src/app/(pair)/index.tsx:68, 100-102`
- **Status:** Unclear

If PIN generation throws (AsyncStorage or crypto), devicePin stays "". The registration query is disabled and the button shows "Registrando..." forever with no error.

### LI-022 — User cannot unpair or log out from the app (dead UI)
- **Feature:** pairing (Also affects: profile-settings)
- **Type:** UX
- **Legacy:** `src/app/(main)/index.tsx:105-114, 200-205, 232-249`, `src/constants/settings.tsx:17-21, 44-48`
- **Status:** Unclear

The "Desvincular" button and "Cerrar sesión" setting are commented out, but handlers (`handleLogout`), modal and strings remain. Unpairing only happens through server signals, so moving a device to another unit requires admin action.

### LI-023 — Unauthorized handling navigates twice
- **Feature:** pairing
- **Type:** Bug
- **Legacy:** `src/app/(main)/index.tsx:122-128`
- **Status:** Unclear

On a 401 the screen calls resetPairing (guards already redirect when isPaired flips) and also `router.replace('/(pair)')`. Effect deps use a `|| false` expression (lint smell).

### LI-024 — React Query cache survives unpair and re-pair
- **Feature:** pairing
- **Type:** Bug
- **Legacy:** `src/contexts/PairingContext.tsx:111-122`, `src/app/_layout.tsx:28-36`
- **Status:** Unclear

resetPairing clears AsyncStorage and the DB but not the shared QueryClient (only notifications are removed). Cached `unit`, `cash`, `advisor`, `resume_cash`, `recent_activity` from the previous unit can show after pairing elsewhere. `lastConnected` is never cleared.

### LI-025 — Pairing route group uses a Tabs navigator with the bar hidden
- **Feature:** pairing
- **Type:** UX
- **Legacy:** `src/app/(pair)/_layout.tsx:8-22`
- **Status:** Unclear

A single screen sits in a hidden-bar Tabs navigator. The Android back button on the pairing screen exits the app (acceptable but undefined).

### LI-026 — Advisor / seller id stamped from a pairing-time AsyncStorage snapshot
- **Feature:** pairing (Also affects: sales, pre-sales, cash)
- **Type:** Data
- **Legacy:** `src/contexts/PairingContext.tsx:104-107`, `src/lib/queries/sales.ts:517-518, 660-661`, `src/lib/queries/cash.ts:78-79`
- **Status:** Unclear

Writes stamp `advisor_id` / `seller_id` from the `@data_unit` JSON saved at pairing (`|| '{}'` fallback). If the server reassigns the advisor the device keeps the stale id until re-paired; a missing key silently stores records with undefined advisor/seller.

### LI-027 — Device token (and new PIN) stored in plaintext AsyncStorage
- **Feature:** pairing (Also affects: auth-pin, offline-sync)
- **Type:** Security
- **Legacy:** `src/contexts/PairingContext.tsx:104-107`, `src/lib/powersync/system.ts:68-74`, `src/hooks/useAuth.ts:15`
- **Status:** Unclear

The long-lived `@auth_token` is stored unencrypted and duplicated into the `lastConnected` key, instead of SecureStore. `@device_password` (the new PIN in plaintext, never read) is also stored there and not removed on unpair.

### LI-028 — Attachment files and image caches not wiped on unpair
- **Feature:** pairing (Also affects: offline-sync)
- **Type:** Data
- **Legacy:** `src/contexts/PairingContext.tsx:111-122`, `src/lib/powersync/storage.ts:51-56, 121-123`
- **Status:** Unclear

`disconnectAndClear` empties the DB, but files in `documentDirectory/attachments` and compressed WEBP images in the cache stay; `deleteFile` does nothing. Photos from the previous unit/org remain on the device, and `lastConnected` stays.

## auth-pin

### LI-029 — Local password synced, stored and compared in plaintext
- **Feature:** auth-pin (Also affects: offline-sync, cash)
- **Type:** Security
- **Legacy:** `src/lib/powersync/schema.ts:42-45`, `src/lib/queries/units.ts:34-38`, `src/app/(main)/index.tsx:67-69`, `src/app/(main)/(more)/change_pin.tsx:101-102`
- **Status:** Unclear

The `devices.password` column holds the user PIN in clear text in local SQLite, replicated from the server; anyone with file access (rooted device, backups) can read it. Verification is a plain string compare: no hash, salt or constant-time compare.

### LI-030 — No attempt limit or lockout on the 4-digit password
- **Feature:** auth-pin
- **Type:** Security
- **Legacy:** `src/app/(main)/index.tsx:66-69`
- **Status:** Unclear

Unlimited instant retries against a 10,000-combination space; no delay, lockout or audit.

### LI-031 — Login password validation does not require digits
- **Feature:** auth-pin
- **Type:** Data
- **Legacy:** `src/utils/schema.ts:18-23`
- **Status:** Unclear

The login schema only checks length 4, so pasted letters pass. Change PIN enforces `^\d{4}$`, so the rules are inconsistent.

### LI-032 — Missing device row shows "wrong password"
- **Feature:** auth-pin
- **Type:** UX
- **Legacy:** `src/app/(main)/index.tsx:67-69`
- **Status:** Unclear

If the devices table is empty (partial sync), every attempt says "Contraseña incorrecta" instead of explaining that data is not ready.

### LI-033 — Login button has no loading state or double-submit guard
- **Feature:** auth-pin
- **Type:** Bug
- **Legacy:** `src/app/(main)/index.tsx:66-86, 190`
- **Status:** Unclear

Submit runs a DB read plus two refetches (one may hit the network for up to 15 s) with no progress indication; repeated taps run the flow several times (duplicate navigation or modals).

### LI-034 — App never re-locks after going to the background
- **Feature:** auth-pin
- **Type:** Security
- **Legacy:** `src/app/_layout.tsx:88-91`, `src/app/(main)/_layout.tsx:41`
- **Status:** Unclear

After the password is entered once, the session stays unlocked until the OS kills the process. No inactivity timeout and no lock on background (AppState only feeds query focus).

### LI-035 — Changed PIN does not take effect locally until sync; dead storage write
- **Feature:** auth-pin
- **Type:** Bug
- **Legacy:** `src/hooks/useAuth.ts:12-16`, `src/app/(main)/index.tsx:67-68`
- **Status:** Unclear

After the change-password API call, login still compares against `devices.password`, updated only when the change syncs down; until then the old PIN works and the new one is rejected. The `@device_password` AsyncStorage write is never read.

### LI-036 — Change PIN pushes a duplicate profile screen
- **Feature:** auth-pin (Also affects: profile-settings)
- **Type:** Bug
- **Legacy:** `src/app/(main)/(more)/change_pin.tsx:124`, `src/app/(main)/(more)/profile.tsx:97`
- **Status:** Unclear

Profile pushes change_pin, and on success change_pin is replaced with profile, leaving [..., profile, profile]; Back returns to the same profile screen.

### LI-037 — Change PIN success has no confirmation
- **Feature:** auth-pin
- **Type:** UX
- **Legacy:** `src/app/(main)/(more)/change_pin.tsx:123-125`
- **Status:** Unclear

No success toast or message; the user is silently navigated away.

### LI-038 — Inconsistent terminology for the user secret
- **Feature:** auth-pin
- **Type:** UX
- **Legacy:** `src/locales/es/home.json` (access.password), `src/locales/es/settings.json` (changePin.*), `src/locales/es/pair.json` (devicePinHint)
- **Status:** Unclear

The same secret is "Contraseña" at login, "PIN de seguridad" in settings and "PIN de usuario" on pairing, while "PIN del dispositivo" is a different concept.

## home

### LI-039 — Login or open-cash succeeds on the server, but the tabs bounce back to the access screen
- **Feature:** home (Also affects: cash)
- **Type:** Bug
- **Legacy:** `src/app/(main)/index.tsx:79-81, 88-94`, `src/app/(main)/(tabs)/_layout.tsx:34-36`, `src/contexts/CashContext.tsx:13-25`
- **Status:** Unclear

The access screen decides "cash open" from the server (online), but the tabs guard uses local `unit_cash`. Right after opening a cash, or when the server is ahead of sync, the tabs redirect back to `/(main)` and the user lands on the password screen until sync catches up.

### LI-040 — Open cash allows double taps and keeps the modal open on error
- **Feature:** home (Also affects: cash)
- **Type:** Bug
- **Legacy:** `src/app/(main)/index.tsx:88-94, 221-231`
- **Status:** Unclear

No pending state on "Abrir", so repeated taps send several `POST /cash/mobile/open-cash`. An empty unit id is sent as "" if the unit has not loaded. On error the toast renders behind the still-open modal.

### LI-041 — Pull-to-refresh spinner on access and Home is a fixed 2 s timer
- **Feature:** home
- **Type:** UX
- **Legacy:** `src/app/(main)/index.tsx:96-103`, `src/app/(main)/(tabs)/home.tsx:86-94`
- **Status:** Unclear

The refresh indicator ignores actual completion; it can stop before data arrives or spin after it is ready.

### LI-042 — Home waits on an advisor query it does not use
- **Feature:** home
- **Type:** Perf
- **Legacy:** `src/app/(main)/(tabs)/home.tsx:67, 96-100, 118`
- **Status:** Unclear

The advisor greeting is commented out, but `isLoadingAdvisor` still blocks the screen behind a spinner (the header avatar fetches it independently).

### LI-043 — Home toast is dead code
- **Feature:** home
- **Type:** UX
- **Legacy:** `src/app/(main)/(tabs)/home.tsx:61, 150`
- **Status:** Unclear

The toast state is never set, so errors on Home are never surfaced.

### LI-044 — Recent activity sorts mixed timestamp fields as strings
- **Feature:** home
- **Type:** Bug
- **Legacy:** `src/lib/queries/sales.ts:1540, 1629-1634`
- **Status:** Unclear

Payments use `payment_date`, other items `created_at`, sorted with string localeCompare. If formats differ (date-only, offset vs Z), order is wrong and the top-5 cut can drop the true latest item.

### LI-045 — Recent-activity unpayments are scoped by time, not by cash
- **Feature:** home
- **Type:** Data
- **Legacy:** `src/lib/queries/sales.ts:1567-1577`
- **Status:** Unclear

Unpayments use `created_at >= cash.opened_at` with no cash or unit filter, while sales, payments and movements are scoped by cash_id; unpayments synced from other contexts can appear.

### LI-046 — Recent activity items are not tappable
- **Feature:** home
- **Type:** UX
- **Legacy:** `src/components/RecentActivityList/index.tsx:68-93`
- **Status:** Unclear

Each item carries sale_id, but there is no navigation to sale or movement detail.

### LI-047 — Null timestamp in recent activity renders "Invalid Date"
- **Feature:** home
- **Type:** Bug
- **Legacy:** `src/components/RecentActivityList/index.tsx:89`
- **Status:** Unclear

`new Date(item.created_at ?? "")` gives Invalid Date and Intl format throws RangeError on some engines, which would crash the screen (no error boundary).

### LI-048 — Home data is not reactive to local DB changes
- **Feature:** home
- **Type:** Data
- **Legacy:** `src/app/(main)/(tabs)/home.tsx:65-72`, `src/hooks/useRefreshOnFocus.ts:4-16`
- **Status:** Unclear

Cash, summary and activity are one-shot queries refreshed only on focus (skipping the first) or manual pull. Changes arriving via sync while Home is visible are not shown; the unit query is never refreshed.

### LI-049 — Action card label splits on every space
- **Feature:** home
- **Type:** UX
- **Legacy:** `src/components/ActionCard/index.tsx:24`
- **Status:** Unclear

Each space becomes a line break; labels with 3+ words (some translations) become tall, misaligned cards.

### LI-050 — Access screen exposes unit data before authentication
- **Feature:** home (Also affects: auth-pin)
- **Type:** Security
- **Legacy:** `src/app/(main)/index.tsx:150-178`
- **Status:** Unclear

Unit number, cash number, loan limit and expense limit are visible to anyone holding the phone before the password.

### LI-051 — Recent activity hides legitimate zero amounts
- **Feature:** home
- **Type:** UX
- **Legacy:** `src/components/RecentActivityList/index.tsx:83-87`
- **Status:** Unclear

The amount renders only when > 0. Fine for unpayments, but a zero-amount sale or movement shows no amount.

## sales

### LI-052 — Direct sale allowed while the customer has a pending pre-sale
- **Feature:** sales (Also affects: pre-sales)
- **Type:** Bug
- **Legacy:** `src/lib/queries/sales.ts:544-563` (vs `697-704`)
- **Status:** Unclear

createPresale rejects customers with a pending application, but createSale does not. A direct credit can be created; if the application is later approved the customer ends up with two credits.

### LI-053 — updateSale does not persist payment_day / payment_start_date
- **Feature:** sales
- **Type:** Data
- **Legacy:** `src/lib/queries/sales.ts:826-837, 853-861`
- **Status:** Unclear

Installments are regenerated with the new payment day, but the sale row keeps the old values. The next edit prefills stale data and the server may disagree with the local calendar.

### LI-054 — Attachments saved after the committed transaction; failure reports an error for a saved record
- **Feature:** sales (Also affects: pre-sales, operations, offline-sync)
- **Type:** Bug
- **Legacy:** `src/lib/queries/sales.ts:630-655, 750-774`, `src/app/(main)/(sales)/create_sale.tsx:198-201`, `src/lib/queries/files.ts:15, 129-151`, `src/lib/queries/cash.ts:119-141`
- **Status:** Unclear

The entity is committed first, then each file is copied/queued and its row inserted. A failure mid-loop leaves an entity with partial files (or a queued upload with no row), and the user sees "could not register" though the credit and its cash movement exist. Retrying fails with "customer already has a credit in this cash" (or "pending application" for presales).

### LI-055 — Double-submit window before the sale mutation becomes pending
- **Feature:** sales (Also affects: pre-sales)
- **Type:** Bug
- **Legacy:** `src/app/(main)/(sales)/create_sale.tsx:162-191, 204-233, 530-544`
- **Status:** Unclear

The guard uses isPending, but processFileUri and location.acquire are awaited before mutateAsync; buttons remain enabled and a second tap starts a second submit.

### LI-056 — Decimal installments accepted on create
- **Feature:** sales
- **Type:** Bug
- **Legacy:** `src/utils/schema.ts:79`, `src/lib/queries/sales.ts:1101-1103, 1145`, `src/app/(main)/(sales)/create_sale.tsx:177, 362`
- **Status:** Unclear

installments_count is a free string; "2.5" passes when installments are modifiable. The sale stores 2.5, the calendar generates 2 rows and installment math uses 2.5. Eligibility truncates, so the UI says eligible while the stored value differs; edit truncates, create doesn't.

### LI-057 — Interest field has no numeric validation; garbage becomes 0, negatives allowed on edit
- **Feature:** sales
- **Type:** Bug
- **Legacy:** `src/utils/schema.ts:80`, `src/app/(main)/(sales)/create_sale.tsx:170`, `src/app/(main)/(sales)/edit_sale.tsx:212`
- **Status:** Unclear

interest_rate is any string; non-numeric input becomes 0% (`Number(x) || 0`). Negative interest is accepted on edit (no eligibility check; validateSaleData doesn't reject negatives when modifiable).

### LI-058 — Payment day carries across frequency changes with a different meaning
- **Feature:** sales
- **Type:** Bug
- **Legacy:** `src/app/(main)/(sales)/create_sale.tsx:145-159, 181`, `src/app/(main)/(sales)/edit_sale.tsx:135-148, 225`, `src/utils/installments.ts:93-119`
- **Status:** Unclear

payment_day is not cleared on frequency change: a weekday (0-6) becomes a day-of-month, a month day 20 becomes "fixed 15/30" for biweekly or an out-of-range weekday for weekly (dates weeks off).

### LI-059 — Edit: changing frequency does not apply that frequency's interest/installments
- **Feature:** sales
- **Type:** UX
- **Legacy:** `src/app/(main)/(sales)/edit_sale.tsx:126-133` (no equivalent of `create_sale.tsx:344-351`)
- **Status:** Unclear

The old interest stays; when the new frequency has non-modifiable values, save fails with "La tasa de interés debe ser igual a X%" with no hint.

### LI-060 — Edit cannot clear comments; emptied fields fall back to old values
- **Feature:** sales
- **Type:** Bug
- **Legacy:** `src/lib/queries/sales.ts:818-834`
- **Status:** Unclear

`data.comments || sale.comments` keeps previous comments when emptied; the same `||` fallback applies to amount/installments/frequency.

### LI-061 — hasActiveSale crashes when no cash is open
- **Feature:** sales (Also affects: customers)
- **Type:** Bug
- **Legacy:** `src/lib/queries/sales.ts:453, 464-468`, `src/app/(main)/(sales)/new_client.tsx:113`
- **Status:** Unclear

Non-null assertion on getCurrentCashOffline(); with no open cash and no active sale, `currentCash.id` throws. create_sale treats the errored check as "no active sale"; in new_client the rejection is unhandled in handleDocument, so the existing-customer card never shows and there is no feedback.

### LI-062 — "Cannot create" message misleading for active credits from earlier cashes
- **Feature:** sales
- **Type:** UX
- **Legacy:** `src/lib/queries/sales.ts:455-461`, `src/locales/es/loans.json` (create.reasons.hasActiveLoan, cannotCreateDescription)
- **Status:** Unclear

hasActiveSale is true for any unfinished credit, but the text says the credit is "registered in this cash… until the cash closes", false for an older unpaid credit.

### LI-063 — Sale details has no error / not-found state
- **Feature:** sales (Also affects: notifications)
- **Type:** UX
- **Legacy:** `src/app/(main)/(sales)/sale_details.tsx:133, 234`
- **Status:** Unclear

If getSaleById throws (e.g. push for a sale not yet synced) the screen renders blank fields, 0 amounts and an active "Pagar crédito" with undefined saleId.

### LI-064 — "Pagar crédito" always visible, even for finished/locked/void credits
- **Feature:** sales (Also affects: collections)
- **Type:** UX
- **Legacy:** `src/app/(main)/(sales)/sale_details.tsx:427-439`
- **Status:** Unclear

The button ignores finished_at, payment_lock_reason and is_active; the error appears only on the pay screen.

### LI-065 — Sale card hides "Pay" for partially paid credits
- **Feature:** sales
- **Type:** UX
- **Legacy:** `src/screens/sales/CardSale/index.tsx:164`
- **Status:** Unclear

isPayable only for status 'active'; 'active_with_payment' credits that still owe money have no Pay button.

### LI-066 — Sale card balance can go negative / status wrong when overpaid
- **Feature:** sales
- **Type:** Bug
- **Legacy:** `src/screens/sales/CardSale/index.tsx:136-141, 159`
- **Status:** Unclear

remainingBalance is not clamped; when paid ≥ total without finished_at, status falls to 'active' instead of paid.

### LI-067 — Semaphore differs between list and details for daily credits
- **Feature:** sales
- **Type:** Data
- **Legacy:** `src/lib/queries/sales.ts:141, 343`
- **Status:** Unclear

listCashSales always passes hasActivityInCurrentCash=false (+1 grace) while details compute real activity, so a daily credit visited today shows different arrears on card and details.

### LI-068 — Zero thresholds classify on-time credits as late
- **Feature:** sales
- **Type:** Bug
- **Legacy:** `src/utils/installments.ts:261-273`, `src/lib/queries/sales.ts:138-140`
- **Status:** Unclear

Unit thresholds default to 0 via `|| 0`; with late_days = 0, lag 0 ≥ 0 → 'late' for every non-advanced credit.

### LI-069 — No cash balance check when disbursing
- **Feature:** sales (Also affects: cash)
- **Type:** Data
- **Legacy:** `src/lib/queries/sales.ts:565-576`, `src/lib/queries/cash.ts:66-110`
- **Status:** Unclear

A sale creates an outcome movement without checking the derived cash balance; cash can go negative.

### LI-070 — allow_sale_renewal and work_days never enforced
- **Feature:** sales
- **Type:** Data
- **Legacy:** `src/lib/powersync/schema.ts:30-31`, `src/utils/installments.ts:125-127`
- **Status:** Unclear

Renewal is always allowed, and daily installments fall on every calendar day including non-working days.

### LI-071 — payment_start_date unreachable from the UI
- **Feature:** sales
- **Type:** UX
- **Legacy:** `src/utils/schema.ts:83`, `src/app/(main)/(sales)/create_sale.tsx:180`
- **Status:** Unclear

Schema and payload support it but no field sets it; the start date is always creation + 1 day.

### LI-072 — Installment start date uses the device timezone
- **Feature:** sales
- **Type:** Data
- **Legacy:** `src/utils/installments.ts:170-181`, `src/utils/functions.ts:102-104`
- **Status:** Unclear

created_at is UTC ISO, but "next day" and expected dates are computed in device local time, while the unit has a timezone (default America/Bogota). Other-TZ devices or sales near midnight get shifted dates; the server may differ.

### LI-073 — Floating-point money and inconsistent rounding in sales
- **Feature:** sales
- **Type:** Data
- **Legacy:** `src/lib/queries/sales.ts:291-293, 534-535, 1028-1030`, `src/screens/sales/CardSale/index.tsx:158`, `src/app/(main)/(sales)/create_sale.tsx:316`
- **Status:** Unclear

Totals and paid amounts are JS floats stored as REAL; installment value is rounded to 2 decimals in some places only; `paid >= total` can miss by float error; N × rounded installment ≠ total. Input is integer-only but interest creates decimals.

### LI-074 — Mixed timestamp formats break string/Date comparisons
- **Feature:** sales (Also affects: pre-sales, cash, collections, operations)
- **Type:** Data
- **Legacy:** `src/lib/queries/sales.ts:154-158, 231, 343, 1180`, `src/lib/queries/cash.ts:472`, `src/app/(main)/(sales)/sale_details.tsx:160-166, 199-203`, `src/screens/operations/MovementForm/index.tsx:149`
- **Status:** Unclear

The device writes ISO "YYYY-MM-DDTHH:mm:ss.sssZ"; server rows (e.g. `opened_at`) may use "YYYY-MM-DD HH:mm:ss" or an offset. Sorts and cash-window filters compare strings lexicographically and misorder same-day rows; `new Date('YYYY-MM-DD HH:mm:ss')` is NaN on Hermes for history/last payment date. Code elsewhere normalizes with parsePowersyncDate.

### LI-075 — Hard-coded Spanish payment method for the synthetic initial payment
- **Feature:** sales
- **Type:** UX
- **Legacy:** `src/app/(main)/(sales)/sale_details.tsx:186`
- **Status:** Unclear

payment_method 'Inicial' is not i18n; harmless today since the label comes from id, but leaks if displayed.

### LI-076 — updateSale calls getSaleById, which may hit the network
- **Feature:** sales
- **Type:** Perf
- **Legacy:** `src/lib/queries/sales.ts:353-356, 780`
- **Status:** Unclear

Edit save runs the full details computation, including a remote fetch (up to 8 s) when local installments are missing.

### LI-077 — Edit-from-presale and finished-sale guards are UI-only
- **Feature:** sales (Also affects: pre-sales)
- **Type:** Bug
- **Legacy:** `src/app/(main)/(sales)/sale_details.tsx:175, 440`, `src/lib/queries/sales.ts:779-882`
- **Status:** Unclear

updateSale doesn't reject sales with presale_id or finished/void sales; any caller (e.g. deep link to edit_sale) can edit an approved application's credit.

### LI-078 — Installment regeneration churns ids
- **Feature:** sales
- **Type:** Perf
- **Legacy:** `src/lib/queries/sales.ts:852-861`
- **Status:** Unclear

Every edit deletes and reinserts all installment rows with new uuids, generating 2N sync ops even when the calendar is unchanged.

### LI-079 — Sale created offline has no initial_paid_amount
- **Feature:** sales
- **Type:** Data
- **Legacy:** `src/lib/queries/sales.ts:579-601`, `src/lib/powersync/schema.ts:300`
- **Status:** Unclear

The column is declared notNull but not set on insert; it relies on a server default after upload.

### LI-080 — Edit allowed on credits from other cashes (only amount blocked)
- **Feature:** sales
- **Type:** Data
- **Legacy:** `src/lib/queries/sales.ts:793-796`
- **Status:** Unclear

Frequency, interest and installments of a credit disbursed in a previous (closed) cash can be changed offline with no audit, changing its total and calendar.

### LI-081 — "Creados hoy" chip actually means "created in this cash"
- **Feature:** sales
- **Type:** UX
- **Legacy:** `src/app/(main)/(tabs)/sales.tsx:30`, `src/locales/es/loans.json` (list.filters.today)
- **Status:** Unclear

A cash open across midnight shows yesterday's credits under "Creados hoy".

### LI-082 — Inconsistent search between sales and pre-sales
- **Feature:** sales (Also affects: pre-sales)
- **Type:** UX
- **Legacy:** `src/app/(main)/(tabs)/sales.tsx:38-50`, `src/lib/queries/sales.ts:243-263`
- **Status:** Unclear

Sales search is instant, accent-insensitive and matches alias; pre-sales search is debounced 800 ms, accent-sensitive, has no alias and matches UUID.

## pre-sales

### LI-083 — Pre-sale validations run outside the transaction (duplicate applications)
- **Feature:** pre-sales
- **Type:** Bug
- **Legacy:** `src/lib/queries/sales.ts:676-748`
- **Status:** Unclear

Active-sale, sale-in-cash and pending-application checks run before db.transaction, so two quick submits can both pass and insert two pending applications.

### LI-084 — Empty installments accepted for pre-sales
- **Feature:** pre-sales
- **Type:** Bug
- **Legacy:** `src/utils/schema.ts:79, 89`, `src/lib/queries/sales.ts:723`
- **Status:** Unclear

installments "" → `Number("")` = 0 passes; the direct sale becomes ineligible but "Enviar a estudio" stores installments_count 0 (the card then divides by 1, showing installment = total).

### LI-085 — Pre-sales list hides older pending applications that still block cash close
- **Feature:** pre-sales (Also affects: cash)
- **Type:** UX
- **Legacy:** `src/lib/queries/sales.ts:231`, `src/lib/queries/cash.ts:518`
- **Status:** Unclear

The list shows only applications created since the cash opened, but cash close counts all pending applications of the unit, so the advisor can be blocked by one they cannot see.

### LI-086 — Query key collision between presale list and presale details
- **Feature:** pre-sales
- **Type:** Bug
- **Legacy:** `src/hooks/useSales.ts:20-25, 35-41`
- **Status:** Unclear

List uses ["presales", searchQuery] and details ["presales", id]. Searching the exact id of an opened application reads the details object as the list (`presales?.map` on an object → crash) or vice versa.

### LI-087 — Pre-sales search input unmounts on every new search term
- **Feature:** pre-sales
- **Type:** UX
- **Legacy:** `src/app/(main)/(more)/pre_sales.tsx:37, 59`
- **Status:** Unclear

Each debounced term creates a new query key → isLoading → a full-screen spinner replaces the screen including the input; focus and keyboard are lost while typing.

### LI-088 — Pre-sales list has no empty, error or pull-to-refresh state
- **Feature:** pre-sales
- **Type:** UX
- **Legacy:** `src/app/(main)/(more)/pre_sales.tsx:59-81`
- **Status:** Unclear

The no-cash error and empty results both render a blank area.

### LI-089 — Pre-sale details omits status, reject reason, amount, total; shows meaningless fields
- **Feature:** pre-sales
- **Type:** UX
- **Legacy:** `src/app/(main)/(sales)/presale_details.tsx:125-167`
- **Status:** Unclear

The advisor cannot see whether or why an application was rejected; "last payment date" and "pending installments" are irrelevant for an application. No not-found state.

### LI-090 — Pre-sale pending_installments_amount holds the installment value
- **Feature:** pre-sales
- **Type:** Data
- **Legacy:** `src/lib/queries/sales.ts:443`
- **Status:** Unclear

A field named pending amount is set to a single installment amount (unused in UI today, but a wrong contract).

### LI-091 — Pre-sale amounts not validated against limits
- **Feature:** pre-sales
- **Type:** Data
- **Legacy:** `src/lib/queries/sales.ts:659-777`
- **Status:** Unclear

No max amount, sales_limit or frequency-enabled checks; any amount up to the input's digit length is stored.

### LI-092 — Pre-sale submit lands on the Sales tab with no confirmation
- **Feature:** pre-sales
- **Type:** UX
- **Legacy:** `src/app/(main)/(sales)/create_sale.tsx:237`
- **Status:** Unclear

After "Enviar a estudio" the user is sent to the Sales tab (where the application doesn't appear) without a success message.

## customers

### LI-093 — Registered-customer search unmounts the screen on every new search term
- **Feature:** customers
- **Type:** UX
- **Legacy:** `src/app/(main)/(sales)/registered_client.tsx:31, 46`
- **Status:** Unclear

The query key includes the term with no placeholder data, so each debounced term replaces the screen with a spinner; the input unmounts, the keyboard closes and focus is lost.

### LI-094 — Registered-customer list has no empty or error state
- **Feature:** customers
- **Type:** UX
- **Legacy:** `src/app/(main)/(sales)/registered_client.tsx:76-79`
- **Status:** Unclear

When nothing matches the list area is blank; a query error (e.g. no unit) is never shown.

### LI-095 — Tapping the customer name starts a loan instead of opening the customer
- **Feature:** customers (Also affects: sales)
- **Type:** UX
- **Legacy:** `src/screens/registered_client/CustomerCard/index.tsx:55`
- **Status:** Unclear

The large name/avatar area navigates to create_sale; only the small "View info" link opens details. Easy to trigger by accident and inconsistent with CardUser.

### LI-096 — Selectable list includes customers blocked by a sale in the current cash
- **Feature:** customers (Also affects: sales)
- **Type:** UX
- **Legacy:** `src/lib/queries/customers.ts:56-59`, `src/lib/queries/sales.ts:463-471`
- **Status:** Unclear

The list excludes only customers with an unfinished sale, but hasActiveSale also blocks any sale in the current cash, so those customers are listed and tapping them only shows an error toast.

### LI-097 — One has-active-sale query per customer card (N+1)
- **Feature:** customers
- **Type:** Perf
- **Legacy:** `src/screens/registered_client/CustomerCard/index.tsx:32`
- **Status:** Unclear

Each card runs its own two-query check; large lists run hundreds of local queries.

### LI-098 — Customer search loads every customer of the unit and filters in JavaScript
- **Feature:** customers
- **Type:** Perf
- **Legacy:** `src/lib/queries/customers.ts:52-111`
- **Status:** Unclear

No SQL filtering, limit or pagination; the list renders in a non-virtualized ScrollView, and the notInArray clause grows with active sales.

### LI-099 — Duplicate document check is exact, not normalized
- **Feature:** customers (Also affects: identity-verification)
- **Type:** Data
- **Legacy:** `src/lib/queries/customers.ts:157-165, 281-290`
- **Status:** Unclear

Create and edit compare the trimmed raw string, while verify-first and the server normalize (strip separators and leading zeros). "1.023.456" and "1023456" can both be created when verify-first is off, or via edit.

### LI-100 — Document length is validated before trimming
- **Feature:** customers
- **Type:** Bug
- **Legacy:** `src/utils/schema.ts:33-37`, `src/screens/new_client/DocumentStep.tsx:129`, `src/lib/queries/customers.ts:151`
- **Status:** Unclear

" 12345 " passes the 6-character minimum because of spaces, then is stored or looked up as "12345".

### LI-101 — Duplicate check counts inactive and deleted customers
- **Feature:** customers
- **Type:** Data
- **Legacy:** `src/lib/queries/customers.ts:157-162`
- **Status:** Unclear

Filters by org and document only; an inactive or soft-deleted customer blocks re-registration with no way out.

### LI-102 — Server says "this unit" but the customer is not synced locally
- **Feature:** customers (Also affects: identity-verification)
- **Type:** Bug
- **Legacy:** `src/app/(main)/(sales)/new_client.tsx:112-114, 192-193`
- **Status:** Unclear

A `this_unit` match may point to a customer not yet downloaded; "View customer" opens a details screen that fails with not-found showing "-", and create_sale may fail too.

### LI-103 — Creation failure after partial success can leave the advisor stuck
- **Feature:** customers
- **Type:** UX
- **Legacy:** `src/app/(main)/(sales)/new_client.tsx:141-168`
- **Status:** Unclear

Save buttons re-enable once the local insert resolves while the gate is still running; a double tap inserts again and fails with "document taken". If navigation fails after the insert, retrying hits the same error.

### LI-104 — Edit customer: form never fills when the unit loads after the customer
- **Feature:** customers
- **Type:** Bug
- **Legacy:** `src/app/(main)/(sales)/edit_customer.tsx:148-173, 175-178`
- **Status:** Unclear

The effect depends on `[customer]` only and returns early while the unit is missing; loading ignores the unit query. The form stays empty and the permission redirect never runs until the customer refetches.

### LI-105 — Edit customer: form usable during the 1.5 s no-permission redirect
- **Feature:** customers
- **Type:** Security
- **Legacy:** `src/app/(main)/(sales)/edit_customer.tsx:151-157`
- **Status:** Unclear

Permission is checked only in the UI after render (toast + delayed replace). The form, Save and deep links still work meanwhile; the data layer has no permission check.

### LI-106 — Edit customer: birth date cannot be cleared
- **Feature:** customers
- **Type:** Bug
- **Legacy:** `src/lib/queries/customers.ts:263-272, 296`
- **Status:** Unclear

An undefined birth date is skipped by the update, so a removed birth date silently stays.

### LI-107 — Edit customer: document type can diverge from a locked document number
- **Feature:** customers (Also affects: identity-verification)
- **Type:** Data
- **Legacy:** `src/app/(main)/(sales)/edit_customer.tsx:132`, `src/lib/queries/customers.ts:277`
- **Status:** Unclear

When document_number is locked it is removed from the payload, but document_type_id from the form is still sent, so type and number can diverge from the verified pair.

### LI-108 — References: city_id written as NaN
- **Feature:** customers
- **Type:** Bug
- **Legacy:** `src/lib/queries/customers.ts:247, 256`
- **Status:** Unclear

`Number(undefined)` gives NaN on every reference create/edit; the forms never send city_id, so an existing city_id is overwritten with NaN/null on edit.

### LI-109 — Add reference: silent redirect without permission
- **Feature:** customers
- **Type:** UX
- **Legacy:** `src/app/(main)/(sales)/create_reference.tsx:83-90`
- **Status:** Unclear

"Add reference" is always enabled; without permission the screen opens, flashes the form, then replaces itself with details with no message (edit_reference shows a toast).

### LI-110 — Delete reference: no permission check, no error feedback, no loading state
- **Feature:** customers
- **Type:** Bug
- **Legacy:** `src/screens/registered_client/ReferenceCard/index.tsx:41-45`
- **Status:** Unclear

Any advisor can delete references without can_edit_customer; errors only go to the console; Delete can be tapped repeatedly while running.

### LI-111 — References are hard-deleted
- **Feature:** customers
- **Type:** Data
- **Legacy:** `src/lib/queries/customers.ts:322`
- **Status:** Unclear

Rows are removed outright with no soft delete or audit trail.

### LI-112 — Reference list order is "reverse of unspecified"
- **Feature:** customers
- **Type:** Bug
- **Legacy:** `src/app/(main)/(sales)/customer_details.tsx:184`
- **Status:** Unclear

The references relation has no orderBy, so reversing it does not guarantee newest first.

### LI-113 — Customer card: edit no-permission toast is unreachable
- **Feature:** customers (Also affects: home, sales, pre-sales)
- **Type:** UX
- **Legacy:** `src/components/CardUser/index.tsx:75-79, 116-122`, `src/app/(main)/(sales)/customer_details.tsx:84-91`
- **Status:** Unclear

The Edit button is disabled when the unit cannot edit customers, so the explanatory toast in the handler never shows; the user sees a dead button with no reason.

### LI-114 — Customer card: tapping it inside details opens the same screen again
- **Feature:** customers
- **Type:** Bug
- **Legacy:** `src/components/CardUser/index.tsx:83-85, 88`
- **Status:** Unclear

CardUser always pushes customer_details, stacking duplicates when already on that screen.

### LI-115 — Customer card: share button does nothing
- **Feature:** customers (Also affects: home, sales, pre-sales)
- **Type:** UX
- **Legacy:** `src/components/CardUser/index.tsx:123-125`
- **Status:** Unclear

The share icon is pressable but has no handler.

### LI-116 — Customer details: fake pull-to-refresh
- **Feature:** customers
- **Type:** UX
- **Legacy:** `src/app/(main)/(sales)/customer_details.tsx:70-76`
- **Status:** Unclear

The spinner shows for a fixed 2 s regardless of the fetch; the callback has empty deps; has-active-sale is not refetched, so "Renew" can be stale.

### LI-117 — Customer details: not-found and errors show no feedback
- **Feature:** customers
- **Type:** UX
- **Legacy:** `src/app/(main)/(sales)/customer_details.tsx:105`, `src/lib/queries/customers.ts:126`
- **Status:** Unclear

A thrown not-found renders a screen full of "-" with working Edit and Renew buttons for a non-existent id.

### LI-118 — "Renew" label for customers who never had a loan
- **Feature:** customers
- **Type:** UX
- **Legacy:** `src/app/(main)/(sales)/customer_details.tsx:241-246`
- **Status:** Unclear

The same "Renew" text shows for a brand-new customer.

### LI-119 — Phone validation is too permissive; "+57" placeholder hard-coded
- **Feature:** customers
- **Type:** Data
- **Legacy:** `src/utils/schema.ts:14, 55-59, 70`
- **Status:** Unclear

No minimum length or digit requirement, so "-", "()" and " + " are valid. The "+57" placeholder is Colombia-only regardless of the unit's country.

### LI-120 — Birth date has no range validation
- **Feature:** customers
- **Type:** Data
- **Legacy:** `src/utils/schema.ts:31`
- **Status:** Unclear

Future dates and implausible ages are accepted.

### LI-121 — Document type required but not marked
- **Feature:** customers
- **Type:** UX
- **Legacy:** `src/screens/new_client/PersonalInfoStep.tsx:141`, `src/utils/schema.ts:38`
- **Status:** Unclear

The label has no "*" though required. The verify-first document step asks no type, so lookup is by number only.

### LI-122 — Inconsistent Cancel semantics in the new-customer wizard
- **Feature:** customers
- **Type:** UX
- **Legacy:** `src/app/(main)/(sales)/new_client.tsx:85-88, 202`, `src/screens/new_client/ReferenceStep.tsx:92-109`
- **Status:** Unclear

"Cancel" on personal info goes back a step in verify-first mode but exits in standard mode; the reference step has no Cancel.

### LI-123 — Optional customer fields stored as "" instead of null
- **Feature:** customers
- **Type:** Data
- **Legacy:** `src/app/(main)/(sales)/new_client.tsx:146-160`, `src/app/(main)/(sales)/create_reference.tsx:59-65`
- **Status:** Unclear

Empty alias, email and other optional fields are stored as "", so "absent" has two representations (null from server, "" from app).

### LI-124 — Customer mutations miss related query keys
- **Feature:** customers
- **Type:** Bug
- **Legacy:** `src/hooks/useCustomers.ts:31-99`
- **Status:** Unclear

Only the ["customers"] prefix is invalidated; "customersWithoutActiveSales", "reference" and "customer_has_active_sale" stay stale until refocus or remount.

### LI-125 — Dead customer code
- **Feature:** customers
- **Type:** Data
- **Legacy:** `src/contexts/NewClientContext.tsx`, `src/hooks/useCustomers.ts:7-12`, `src/lib/queries/customers.ts:16-50`
- **Status:** Unclear

NewClientContext, useListCustomers and listAllCustomer are unused; search logic is duplicated across the two list functions.

### LI-126 — customer_files loaded but never shown
- **Feature:** customers
- **Type:** Perf
- **Legacy:** `src/lib/queries/customers.ts:117-120`
- **Status:** Unclear

Every customer load joins files and attachments, but nothing displays them.

### LI-127 — Reference card shows UUID as "ID" and omits phone
- **Feature:** customers
- **Type:** UX
- **Legacy:** `src/screens/registered_client/ReferenceCard/index.tsx:71`
- **Status:** Unclear

The first 8 characters of the UUID are meaningless to advisors; the reference phone is not shown on the card.

### LI-128 — Reference sync scoped with a copied unit id
- **Feature:** customers (Also affects: offline-sync)
- **Type:** Data
- **Legacy:** `src/lib/queries/customers.ts:206, 245`
- **Status:** Unclear

References carry `sync_unit_id` copied from the unit or customer; if the customer moves units, references keep the old scope.

## identity-verification

### LI-129 — Verify-first: document can be changed after lookup or verification
- **Feature:** identity-verification (Also affects: customers)
- **Type:** Security
- **Legacy:** `src/screens/new_client/PersonalInfoStep.tsx:147`, `src/app/(main)/(sales)/new_client.tsx:154-155`
- **Status:** Unclear

When the identity has no document number (unverified, or liveness-only), document number and type stay editable, so a customer can be created under document A's server-reserved id with document B, bypassing B's lookup and verification.

### LI-130 — Verify-first `asPresale` flag is dropped
- **Feature:** identity-verification (Also affects: pre-sales, sales)
- **Type:** Bug
- **Legacy:** `src/app/(main)/(sales)/new_client.tsx:119-122`
- **Status:** Unclear

An "unverified, credit only as application" result is treated like any unverified customer; the presale restriction shown on screen is not carried to create_sale, which re-runs the gate and may allow a full sale.

### LI-131 — Verify-first local match is organization-wide and includes inactive customers
- **Feature:** identity-verification (Also affects: customers)
- **Type:** Bug
- **Legacy:** `src/features/identity-verification/infrastructure/local/powersyncLocalCustomers.ts:19-23`
- **Status:** Unclear

Copy says "customers of this unit", but the query has no unit_id or is_active filter; an inactive or other-unit customer is returned as "existing" and the advisor is sent to create a loan for them.

### LI-132 — Full table scan of all customers on every verify-first lookup
- **Feature:** identity-verification
- **Type:** Perf
- **Legacy:** `src/features/identity-verification/infrastructure/local/powersyncLocalCustomers.ts:19-24`
- **Status:** Unclear

Every org customer row is loaded and normalized in JS per check; a normalized column or index would avoid it.

### LI-133 — Post-create gate result is ignored
- **Feature:** identity-verification (Also affects: customers)
- **Type:** UX
- **Legacy:** `src/app/(main)/(sales)/new_client.tsx:166-167`
- **Status:** Unclear

`blocked` or `cancelled` from the `customer_created` gate is discarded and the app goes to create_sale. Unavailable with fallback block still offers "Continue unverified"; the customer stays unverified with no UI marker.

### LI-134 — Identity gate skipped before the first policy fetch
- **Feature:** identity-verification
- **Type:** Security
- **Legacy:** `src/features/identity-verification/infrastructure/cache/asyncStoragePolicyStore.ts:30-37`, `src/features/identity-verification/presentation/IdentityGateProvider.tsx:60-69`
- **Status:** Unclear

After pairing or a token change, the cached policy is null until the background refresh finishes (forever offline). Verify-first and every gate resolve as not_required, so customers and credits can be created without required verification.

### LI-135 — Concurrent gate calls silently return "cancelled"
- **Feature:** identity-verification
- **Type:** UX
- **Legacy:** `src/features/identity-verification/presentation/IdentityGateProvider.tsx:112, 134`
- **Status:** Unclear

A second call while one is busy resolves `cancelled` with no feedback; on the document step it looks like a dead button.

### LI-136 — Unexpected gate errors look like a cancellation
- **Feature:** identity-verification
- **Type:** UX
- **Legacy:** `src/features/identity-verification/presentation/IdentityGateProvider.tsx:117-121`
- **Status:** Unclear

A crash in the gate becomes `cancelled` with only a console warning; the modal vanishes with no message.

### LI-137 — `customer_not_found` treated as generic unavailable
- **Feature:** identity-verification
- **Type:** UX
- **Legacy:** `src/features/identity-verification/application/ensureVerified.ts:107-121`
- **Status:** Unclear

When the server does not yet have the customer (sync lag after the 30 s wait), the advisor sees the generic "unavailable" message with no hint to wait for sync.

### LI-138 — Gate warnings may log PII
- **Feature:** identity-verification
- **Type:** Security
- **Legacy:** `src/features/identity-verification/application/ensureVerified.ts:66, 112`, `src/features/identity-verification/composition.ts:56-58`, `src/features/identity-verification/presentation/IdentityGateProvider.tsx:119, 141`
- **Status:** Unclear

Full error objects go to console.warn; Axios errors include request config and body (document_number, customer_id, session token).

### LI-139 — Weak identity policy fingerprint
- **Feature:** identity-verification
- **Type:** Security
- **Legacy:** `src/features/identity-verification/infrastructure/cache/asyncStoragePolicyStore.ts:20-24`
- **Status:** Unclear

A 32-bit djb2 hash of the auth token; collisions could apply another org's cached policy. Low risk.

### LI-140 — Verified identity overrides with `||` lose intentional empties and mix sources
- **Feature:** identity-verification (Also affects: customers)
- **Type:** Data
- **Legacy:** `src/app/(main)/(sales)/new_client.tsx:149-158`
- **Status:** Unclear

Birth date uses `??` while other fields use `||`. When the identity has a document number but no type, type comes from the form and number from the document, with no check that they match.

### LI-141 — Server identity document may not match the local duplicate format
- **Feature:** identity-verification (Also affects: customers)
- **Type:** Data
- **Legacy:** `src/app/(main)/(sales)/new_client.tsx:154`, `src/lib/queries/customers.ts:157-162`
- **Status:** Unclear

The verified document_number may be formatted differently from local rows, so the exact-match duplicate check misses an existing local customer.

### LI-142 — Identity policy refresh throttle counts failed attempts
- **Feature:** identity-verification
- **Type:** Bug
- **Legacy:** `src/features/identity-verification/presentation/IdentityGateProvider.tsx:61-64`
- **Status:** Unclear

lastRefresh is set before the request; if the first fetch fails (offline at launch), no retry happens for 10 minutes even after network returns.

### LI-143 — Verify-first decision made on a stale "active" flag
- **Feature:** identity-verification
- **Type:** UX
- **Legacy:** `src/app/(main)/(sales)/new_client.tsx:57, 60-63`, `src/features/identity-verification/presentation/useNewCustomerVerification.ts:20-28`
- **Status:** Unclear

`active` is read once on mount; if the policy refreshes mid-wizard, step count and layout don't update. Verify-first turned on mid-wizard applies only through the post-save gate.

## collections

### LI-144 — Payment saved without approval code when approval is required
- **Feature:** collections
- **Type:** Security
- **Legacy:** `src/lib/queries/sales.ts:940`
- **Status:** Unclear

The data layer validates only when `needsApproval && request.payment_approval_code`; with no code (other callers, UI regression) a payment exceeding `max_payment_limit` is saved unapproved.

### LI-145 — Approved approval code can be reused
- **Feature:** collections
- **Type:** Security
- **Legacy:** `src/lib/queries/sales.ts:941-948`
- **Status:** Unclear

The save-time lookup does not filter `is_used = 0` nor by unit; a consumed code can validate another payment of the same sale (amount within ±1).

### LI-146 — Approval code generated on the device with Math.random (4 digits)
- **Feature:** collections
- **Type:** Security
- **Legacy:** `src/lib/queries/paymentApprovals.ts:198`
- **Status:** Unclear

The "llave" is created client-side, stored locally before approval, 4 digits from a non-cryptographic RNG. The collector's device knows the code before the office approves; the server must not trust it.

### LI-147 — Approval request inserts a row with undefined cash/unit
- **Feature:** collections
- **Type:** Bug
- **Legacy:** `src/lib/queries/paymentApprovals.ts:195-196, 219-224`
- **Status:** Unclear

`getCurrentCashOffline()` can return null and `cash?.id` goes into NOT NULL `cash_id`; `getUnit` throws if absent. Failure surfaces as a generic toast; no open-cash check before requesting.

### LI-148 — Inconsistent approval amount tolerances
- **Feature:** collections
- **Type:** Data
- **Legacy:** `src/lib/queries/paymentApprovals.ts:155, 202`, `src/lib/queries/sales.ts:953`
- **Status:** Unclear

Auto-fill and dedupe use ±0.1 (comment says "1 cent"), save-time validation ±1; an approval may validate at save but never auto-fill, or vice versa.

### LI-149 — UI and data layer compute "needs approval" differently
- **Feature:** collections
- **Type:** Bug
- **Legacy:** `src/app/(main)/(collection)/pay.tsx:103-106`, `src/lib/queries/sales.ts:928-931`
- **Status:** Unclear

The screen uses selected installments (quote) or allowed count (total); data uses ceil(amount / installment). With capping or rounding, one side may require approval and the other not.

### LI-150 — Approval check fails open on error
- **Feature:** collections
- **Type:** Security
- **Legacy:** `src/lib/queries/sales.ts:923-934`
- **Status:** Unclear

Errors computing `needsApproval` are caught and logged, leaving it false, so the payment proceeds unvalidated.

### LI-151 — Typed approval key wiped when the amount changes
- **Feature:** collections
- **Type:** UX
- **Legacy:** `src/hooks/usePaymentApproval.ts:110-124`
- **Status:** Unclear

Each amount change re-runs the lookup and clears the key and "requested" flag if no local approved row matches; a key typed from a phone call is lost. Async results can arrive out of order and set a stale key.

### LI-152 — Approval auto-fill effect misses saleId dependency and overwrites typed keys
- **Feature:** collections (Also affects: notifications)
- **Type:** Bug
- **Legacy:** `src/hooks/usePaymentApproval.ts:89-108`
- **Status:** Unclear

The effect filters notifications by `saleId` but depends only on `[notifications, setValue]`, so switching sale without new notifications doesn't re-run; it also overwrites any typed key whenever notifications change.

### LI-153 — "Llave solicitada" shown even when nothing was created; native alert
- **Feature:** collections
- **Type:** UX
- **Legacy:** `src/hooks/usePaymentApproval.ts:81-86`, `src/lib/queries/paymentApprovals.ts:215-217`
- **Status:** Unclear

If a pending request exists the insert is skipped silently but the same success alert shows. Uses raw `alert()` instead of the app toast; no loading state on the button.

### LI-154 — Dead remote approval API
- **Feature:** collections
- **Type:** UX
- **Legacy:** `src/services/paymentApprovals.ts:5-82`, `src/hooks/useSales.ts:134-144`, `src/hooks/usePaymentApproval.ts:10, 18-23`
- **Status:** Unclear

request/confirm/list endpoints and hooks, plus `getPaymentApprovalByCode`/`markApprovalUsedLocal`, are imported but unused; confusing about which flow is real.

### LI-155 — Second payment of the day silently replaces the first
- **Feature:** collections (Also affects: cash)
- **Type:** Data
- **Legacy:** `src/lib/queries/sales.ts:977-990`
- **Status:** Unclear

Any payment deletes previous payments of the sale in the same cash (and their movements). 10 in the morning then 5 in the afternoon erases the 10; the UI gives no hint that the amount must be the day's total.

### LI-156 — Missed payment silently deletes the day's payment
- **Feature:** collections (Also affects: cash)
- **Type:** Data
- **Legacy:** `src/lib/queries/sales.ts:1475-1478`
- **Status:** Unclear

Registering "No pago" deletes the sale's payments in the current cash (and their movements, reducing cash) with no confirmation.

### LI-157 — Payment photos saved outside the transaction; error after commit
- **Feature:** collections (Also affects: offline-sync)
- **Type:** Bug
- **Legacy:** `src/lib/queries/sales.ts:969, 1060-1080`, `src/app/(main)/(collection)/pay.tsx:142-144`
- **Status:** Unclear

A comment says payment attachments are unsupported, yet files are attached after commit. If saving fails the payment is stored but an error toast shows; a retry replaces the payment.

### LI-158 — "Missed payment today" and close-summary visits scoped by time, not cash
- **Feature:** collections (Also affects: cash)
- **Type:** Data
- **Legacy:** `src/lib/queries/sales.ts:1180, 1451-1456`, `src/lib/queries/cash.ts:467-472, 501-506`
- **Status:** Unclear

The route list and close summary (`actual_visits`) use `created_at >= cash.opened_at` (any cash, string compare) while writes/deletes use `cash_id`. Missed payments from other units/cashes or format mismatches can mark rows unpaid, miscount visits and unblock close incorrectly.

### LI-159 — Saving a payment or missed payment can call the network
- **Feature:** collections
- **Type:** Perf
- **Legacy:** `src/lib/queries/sales.ts:353-354, 885, 1427`
- **Status:** Unclear

createPayment/createUnpayment call getSaleById, which fetches remotely when no local installments exist; offline this waits for a network timeout.

### LI-160 — Installment amount rounding vs integer currency in payments
- **Feature:** collections
- **Type:** Data
- **Legacy:** `src/lib/queries/sales.ts:291-293, 405`, `src/app/(main)/(collection)/pay.tsx:95`
- **Status:** Unclear

The installment amount is rounded to cents while inputs are integer-only; n × rounded installment can be fractional, ceil(allowed / installment) on floats can add a spurious installment, and last-installment residue is unhandled.

### LI-161 — Balance shown differently on collection card vs summary card
- **Feature:** collections
- **Type:** UX
- **Legacy:** `src/screens/collection/CardCollection/index.tsx:157`, `src/screens/collection/CardInfo/index.tsx:307-309`
- **Status:** Unclear

List card balance = total − paid (can be negative); the pay screen card clamps at 0. The summary card date row shows the sale creation date-time with no label.

### LI-162 — Pay / No pay offered on paid-off loans
- **Feature:** collections
- **Type:** UX
- **Legacy:** `src/screens/collection/CardCollection/index.tsx:214-230`
- **Status:** Unclear

Rows with status cancelled still show both buttons; the pay screen then shows 0 allowed or a lock.

### LI-163 — Route list errors shown as "no pending collections"
- **Feature:** collections
- **Type:** UX
- **Legacy:** `src/app/(main)/(tabs)/collections.tsx:88, 198-209`
- **Status:** Unclear

A query error (no open cash, missing unit, DB error) has no error state; the user sees the empty message.

### LI-164 — "Other amount" has no inline validation
- **Feature:** collections
- **Type:** UX
- **Legacy:** `src/utils/schema.ts:106-108`, `src/app/(main)/(collection)/pay.tsx:163-170`
- **Status:** Unclear

The schema only requires a string; exceeding the balance is reported only after submit via toast; no max shown.

### LI-165 — returnTo param ignored on pay / unpay
- **Feature:** collections
- **Type:** UX
- **Legacy:** `src/app/(main)/(collection)/pay.tsx:45, 122-126`, `src/app/(main)/(collection)/unpay.tsx:43, 115-127`
- **Status:** Unclear

Callers pass returnTo but screens always `back()`; leftover commented navigation code.

### LI-166 — Missed-payment comments unbounded
- **Feature:** collections
- **Type:** Data
- **Legacy:** `src/utils/schema.ts:100`
- **Status:** Unclear

No max length on comments (other forms cap at 250).

### LI-167 — Unscheduled list loads the entire active portfolio into memory
- **Feature:** collections
- **Type:** Perf
- **Legacy:** `src/lib/queries/sales.ts:1394-1400`
- **Status:** Unclear

All active sales with customers are loaded and filtered in JS; heavy on large portfolios.

### LI-168 — Unpay reasons query errors ignored
- **Feature:** collections
- **Type:** UX
- **Legacy:** `src/app/(main)/(collection)/unpay.tsx:51-57`
- **Status:** Unclear

If reasons fail to load, the select is empty with no message and the user cannot submit.

### LI-169 — Quote-mode installment count not reset on mode switch
- **Feature:** collections
- **Type:** UX
- **Legacy:** `src/app/(main)/(collection)/pay.tsx:183-186`
- **Status:** Unclear

Returning to "Cuota" keeps a previous count; with the cap by allowed payment, the amount may be less than n × installment with no explanation.

## operations

### LI-170 — Movement amount 0 accepted on edit; empty amount passes the form
- **Feature:** operations
- **Type:** Bug
- **Legacy:** `src/lib/queries/cash.ts:220-224`, `src/screens/operations/MovementForm/index.tsx:63-67`
- **Status:** Unclear

The form schema has no required/positive rule (empty → 0). On update, `data.amount && …` skips validation for 0, so a movement can be saved with amount 0.

### LI-171 — Real error messages discarded on movement create/update
- **Feature:** operations
- **Type:** UX
- **Legacy:** `src/screens/operations/MovementForm/index.tsx:223, 233-236, 264`
- **Status:** Unclear

Specific errors (no open cash, amount max, other cash) are replaced with generic toasts.

### LI-172 — Movement delete has no confirmation and swallows errors
- **Feature:** operations
- **Type:** UX
- **Legacy:** `src/app/(main)/(tabs)/operations.tsx:153-161`
- **Status:** Unclear

One tap deletes money records; failures (e.g. other cash) are only logged and the sheet stays open with no feedback.

### LI-173 — Sale disbursement movements can be edited/deleted
- **Feature:** operations (Also affects: sales, cash)
- **Type:** Data
- **Legacy:** `src/app/(main)/(tabs)/operations.tsx:226-237`, `src/lib/queries/cash.ts:256-277`
- **Status:** Unclear

Device-created disbursements have no movement type and are hidden, but any `sale` movement with a type (e.g. server-created) is listed with Edit/Delete, unrestricted by category, desyncing loans and cash balance.

### LI-174 — Deleting a movement orphans its files
- **Feature:** operations
- **Type:** Data
- **Legacy:** `src/lib/queries/cash.ts:275`
- **Status:** Unclear

unit_cash_movement_files rows and attachments are left behind.

### LI-175 — Edit movement screen spins forever for a missing movement
- **Feature:** operations
- **Type:** UX
- **Legacy:** `src/app/(main)/(operations)/edit/[id].tsx:21`
- **Status:** Unclear

`isLoading || !movement` → spinner; not-found or query error never resolves.

### LI-176 — Expense limits enforced only client-side and can be stale
- **Feature:** operations
- **Type:** Bug
- **Legacy:** `src/screens/operations/MovementForm/index.tsx:269-280`, `src/hooks/useCash.ts:71-83, 239-248`, `src/lib/queries/cash.ts:66-89`
- **Status:** Unclear

createCashMovement does not check daily limits; mutations do not invalidate `["current_expense"]`, so counters may be stale until refocus/remount.

### LI-177 — "Enviar a estudio" not disabled for invalid movements
- **Feature:** operations
- **Type:** UX
- **Legacy:** `src/screens/operations/MovementForm/index.tsx:355-357`
- **Status:** Unclear

The draft button ignores isValid and limits (validation still runs on press), unlike Save; unclear whether bypassing limits is intended.

### LI-178 — Editing a sale movement uses the expense config
- **Feature:** operations
- **Type:** Bug
- **Legacy:** `src/screens/operations/MovementForm/index.tsx:110`, `src/app/(main)/(operations)/edit/[id].tsx:23`
- **Status:** Unclear

Category `sale` falls back to expense config (direction outcome) while types are queried for `sale`; title/labels mismatch and update overwrites direction/category.

### LI-179 — Movement photo failure after insert → duplicate on retry
- **Feature:** operations (Also affects: offline-sync)
- **Type:** Bug
- **Legacy:** `src/lib/queries/cash.ts:120-143`, `src/screens/operations/MovementForm/index.tsx:227-236`
- **Status:** Unclear

The movement row is committed before files; a file error shows "createError", and a retry creates a second movement.

### LI-180 — Unknown movement categories displayed as "Gasto"
- **Feature:** operations
- **Type:** UX
- **Legacy:** `src/screens/operations/CardMovement/index.tsx:41`, `src/app/(main)/(tabs)/operations.tsx:214`
- **Status:** Unclear

`sale` movements (listed, with a chip) render with the expense icon and label.

### LI-181 — Expense requests screen lacks empty/error/refresh
- **Feature:** operations
- **Type:** UX
- **Legacy:** `src/app/(main)/(more)/pre_discharges.tsx:69, 105-109`
- **Status:** Unclear

No empty message, error state or pull-to-refresh; review results only appear after refocus/remount.

### LI-182 — Inconsistent movement max amount
- **Feature:** operations
- **Type:** Data
- **Legacy:** `src/screens/operations/MovementForm/index.tsx:54`, `src/lib/queries/cash.ts:87, 163, 223`
- **Status:** Unclear

The form caps at 99,999,999, the data layer at 999,999,999.

### LI-183 — Editing blocked when expense count already above limit
- **Feature:** operations
- **Type:** UX
- **Legacy:** `src/screens/operations/MovementForm/index.tsx:277-280`
- **Status:** Unclear

On edit, delta is 0 but `count > limit` (e.g. limit lowered mid-day) disables updating any expense, even to lower its amount.

### LI-184 — Errors and "no cash" swallowed in movement hooks
- **Feature:** operations
- **Type:** UX
- **Legacy:** `src/hooks/useCash.ts:161-198`
- **Status:** Unclear

All list/get hooks `.catch(() => null)`; screens can't distinguish empty from failure.

## cash

### LI-185 — Cash gate and data layer disagree on "current cash"
- **Feature:** cash (Also affects: home)
- **Type:** Bug
- **Legacy:** `src/contexts/CashContext.tsx:11, 14-21`, `src/lib/queries/cash.ts:23-27`
- **Status:** Unclear

The gate uses the latest row by id (uuid order) and checks closed_at; data queries use the latest opened_at among rows with closed_at NULL. With several rows (other units synced, out-of-order ids) they disagree. The gate starts as `opened = true` before the first result, briefly letting the tabs render.

### LI-186 — Pending review counts not scoped to cash/unit
- **Feature:** cash (Also affects: operations, pre-sales)
- **Type:** Bug
- **Legacy:** `src/lib/queries/cash.ts:516-518`
- **Status:** Unclear

Counts all local pending pre_movements and presales; stale pending rows from older cashes block closing.

### LI-187 — Possible close deadlock with locked scheduled sales
- **Feature:** cash (Also affects: collections)
- **Type:** Bug
- **Legacy:** `src/app/(main)/(more)/close_cash.tsx:152-156`, `src/lib/queries/sales.ts:890-892, 1432-1434`
- **Status:** Unclear

Close requires every scheduled sale visited (payment or missed payment), but locked sales reject both; a scheduled sale locked during the day makes closing impossible.

### LI-188 — Pending-upload check failure treated as "nothing pending"
- **Feature:** cash (Also affects: offline-sync)
- **Type:** Bug
- **Legacy:** `src/app/(main)/(more)/close_cash.tsx:108-116`
- **Status:** Unclear

Errors return false, so the server may close the cash before local data is uploaded.

### LI-189 — Close button has no loading / double-tap guard
- **Feature:** cash
- **Type:** UX
- **Legacy:** `src/app/(main)/(more)/close_cash.tsx:215-225, 354`
- **Status:** Unclear

After confirm there is no spinner while the API runs; "Cerrar caja" can be tapped again and slow requests look frozen.

### LI-190 — Close success toast never visible
- **Feature:** cash
- **Type:** UX
- **Legacy:** `src/app/(main)/(more)/close_cash.tsx:219-221`
- **Status:** Unclear

The toast is set, then the screen is immediately replaced and the cache cleared.

### LI-191 — Offline close with nothing pending gives a generic error
- **Feature:** cash
- **Type:** UX
- **Legacy:** `src/app/(main)/(more)/close_cash.tsx:171-189, 224`
- **Status:** Unclear

Connectivity is checked only when uploads are pending; otherwise offline close fails with "Error al cerrar la caja".

### LI-192 — Online and offline cash-state shapes differ
- **Feature:** cash (Also affects: home)
- **Type:** Data
- **Legacy:** `src/hooks/useCash.ts:46-55`, `src/app/(main)/index.tsx:74`
- **Status:** Unclear

Online returns the raw server payload (may contain `status: 'error'`), offline returns `{cash, is_open}`; consumers check fields that exist in only one shape.

### LI-193 — Missing cash or snapshot shown as zeros on Home and close summary
- **Feature:** cash (Also affects: home)
- **Type:** UX
- **Legacy:** `src/hooks/useCash.ts:28-34, 228-237`, `src/lib/queries/cash.ts:392-404`, `src/app/(main)/(tabs)/home.tsx:126-138`, `src/app/(main)/(more)/close_cash.tsx:264-347`
- **Status:** Unclear

"No open cash" and "snapshot not found" are swallowed into null and rendered as `$ 0`, so missing data looks like real zeros. On the close screen visits show "0/0", which passes the visits check (0 ≥ 0).

### LI-194 — Cash session can span calendar days
- **Feature:** cash
- **Type:** Data
- **Legacy:** `src/lib/queries/cash.ts:23-28`, `src/lib/powersync/schema.ts:186`
- **Status:** Unclear

No check that the open cash's business_date is today; a cash left open overnight keeps yesterday's route snapshot and limits.

## geolocation

### LI-195 — Optional mode never re-asks location permission after "Not now"
- **Feature:** geolocation
- **Type:** UX
- **Legacy:** `src/features/geolocation/application/locator.ts:110-113`
- **Status:** Unclear

The explanation is shown once per install; afterwards warm-up never shows the OS prompt. The only path is system settings, so every operation records "denied".

### LI-196 — Location chip shows a stale "ready"
- **Feature:** geolocation
- **Type:** UX
- **Legacy:** `src/features/geolocation/application/locator.ts:81-92`
- **Status:** Unclear

Once a fix exists, state stays "ready ±N m" (failures don't update it), even when the fix is far older than max_fix_age_s or hours later.

### LI-197 — Location chip stays "denied" after granting permission in Settings
- **Feature:** geolocation
- **Type:** UX
- **Legacy:** `src/features/geolocation/presentation/useOperationLocation.ts:58-62`
- **Status:** Unclear

Prepare runs on screen focus only; returning from system settings doesn't refocus, so the chip shows the old failure until capture or navigation.

### LI-198 — Geolocation policy refresh throttle counts failed attempts
- **Feature:** geolocation
- **Type:** Bug
- **Legacy:** `src/features/geolocation/presentation/GeolocationProvider.tsx:68-74`
- **Status:** Unclear

lastRefresh is set before the request; an offline failure blocks retries for 10 minutes even when connectivity returns.

### LI-199 — Geolocation policy null on first offline launch disables required mode
- **Feature:** geolocation
- **Type:** Data
- **Legacy:** `src/features/geolocation/infrastructure/cache/asyncStorageStores.ts:36-41`
- **Status:** Unclear

After pairing (or a new token fingerprint) without network, policy is null → feature off, so operations in an org requiring location are saved without it.

### LI-200 — Double-tap acquire returns proceed:false silently
- **Feature:** geolocation
- **Type:** UX
- **Legacy:** `src/features/geolocation/presentation/useOperationLocation.ts:68`
- **Status:** Unclear

A second confirm while acquiring returns proceed:false with no feedback; correct guard, but not all screens disable their button using `acquiring`.

### LI-201 — Location mode computed from a stale closure vs live policy
- **Feature:** geolocation
- **Type:** Bug
- **Legacy:** `src/features/geolocation/presentation/useOperationLocation.ts:66`, `src/features/geolocation/presentation/GeolocationProvider.tsx:113-118`
- **Status:** Unclear

Mode comes from the render-time policy while evaluation uses the live policyRef; if the policy changes between render and acquire, mode and limits come from different policies.

### LI-202 — Required mode loops when permission is permanently denied
- **Feature:** geolocation
- **Type:** UX
- **Legacy:** `src/features/geolocation/presentation/GeolocationProvider.tsx:127-131`
- **Status:** Unclear

With canAskAgain=false, Retry silently does nothing and re-shows the same dialog after up to 8 s; no hint that only Settings can fix it.

### LI-203 — geo_events insert failure inside a transaction is swallowed
- **Feature:** geolocation
- **Type:** Data
- **Legacy:** `src/lib/queries/geoEvents.ts:35-57`
- **Status:** Unclear

In required mode a failed insert silently saves the operation without its geo record (console.warn only).

### LI-204 — No mock-location detection on iOS
- **Feature:** geolocation
- **Type:** Security
- **Legacy:** `src/features/geolocation/infrastructure/location/expoLocationProvider.ts:22-23`
- **Status:** Unclear

reject_mocked is ineffective on iOS since is_mocked is always false.

## notifications

### LI-205 — Duplicate foregroundWillDisplay handlers call display() twice
- **Feature:** notifications (Also affects: app-shell)
- **Type:** Bug
- **Legacy:** `src/app/_layout.tsx:78-85`, `src/contexts/NotificationsContext.tsx:200-215, 236`
- **Status:** Unclear

Root layout (`getNotification().display()`) and the notifications context (`notification.display()`) each call display on the same notification, risking duplicate banners and relying on undocumented OneSignal behavior. The root listener is never removed, so StrictMode or fast refresh adds more.

### LI-206 — Push-derived inbox items duplicate server items when notification_id is missing
- **Feature:** notifications
- **Type:** Bug
- **Legacy:** `src/contexts/NotificationsContext.tsx:81-90`
- **Status:** Unclear

Without additionalData.notification_id, the item gets the OneSignal id or a timestamp; the server copy later arrives with a different id and both appear. Timestamp ids also break the "UUIDv7 max" ordering assumption.

### LI-207 — Push tap always opens the inbox, not the target screen
- **Feature:** notifications
- **Type:** UX
- **Legacy:** `src/contexts/NotificationsContext.tsx:48, 220`
- **Status:** Unclear

A tap queues `INBOX_ROUTE` although `routeFromNotification` could route straight to `sale_details` and other screens; the user needs two taps.

### LI-208 — Empty inbox cannot be pulled to refresh; no loading/error states
- **Feature:** notifications
- **Type:** UX
- **Legacy:** `src/app/(main)/(more)/notifications.tsx:113-133`
- **Status:** Unclear

RefreshControl is only on the FlatList, not the empty view. Fetch errors are silent and the empty state shows during first load.

### LI-209 — Payment approval codes travel in push payload and AsyncStorage
- **Feature:** notifications (Also affects: collections)
- **Type:** Security
- **Legacy:** `src/hooks/usePaymentApproval.ts:88-107`, `src/contexts/NotificationsContext.tsx:141`
- **Status:** Unclear

The approval code (authorizes over-limit payments) is in push data, visible in lock-screen payload / OneSignal dashboard, and persisted unencrypted in `@notifications_inbox`.

### LI-210 — OneSignal not logged out on unpair
- **Feature:** notifications (Also affects: pairing)
- **Type:** Security
- **Legacy:** `src/contexts/PairingContext.tsx:92-96, 111-122`
- **Status:** Unclear

The external id (the device PIN) is logged in before pairing and never logged out; the device keeps receiving pushes for the previous unit until re-paired, and targeting relies entirely on the server mapping PIN to unit.

### LI-211 — OneSignal setLanguage may run before initialize
- **Feature:** notifications
- **Type:** Bug
- **Legacy:** `src/i18n/index.ts:51-60`, `src/app/_layout.tsx:68-70`
- **Status:** Unclear

languageChanged fires during module init / loadLanguagePreference before the root effect initializes OneSignal; the call may fail (caught) and the push language is not set until the next change.

### LI-212 — Push permission requested on every cold start, before pairing, with no explanation
- **Feature:** notifications (Also affects: app-shell, pairing)
- **Type:** UX
- **Legacy:** `src/app/_layout.tsx:74`
- **Status:** Unclear

`OneSignal.Notifications.requestPermission(false)` runs at every launch, so the OS prompt can appear on the pairing screen with no pre-prompt. If denied there is no handling and no in-app way to re-enable.

### LI-213 — Unused import and dead markAllAsRead in notifications
- **Feature:** notifications
- **Type:** UX
- **Legacy:** `src/app/(main)/(more)/notifications.tsx:23`, `src/contexts/NotificationsContext.tsx:258`
- **Status:** Unclear

formatterShortDate is unused; markAllAsRead is exposed but no UI uses it.

## profile-settings

### LI-214 — Profile phone shows a hardcoded "(54)" prefix
- **Feature:** profile-settings
- **Type:** Bug
- **Legacy:** `src/app/(main)/(more)/profile.tsx:82-83`
- **Status:** Unclear

Argentina's code is prepended to every advisor phone regardless of unit country (units are mostly Colombian/Brazilian), even when the phone is missing ("(54) -").

### LI-215 — Profile name shows "null" or "undefined"
- **Feature:** profile-settings
- **Type:** Bug
- **Legacy:** `src/app/(main)/(more)/profile.tsx:76-79`
- **Status:** Unclear

Template strings join names without null checks ("Juan null"); the `|| "-"` fallback never applies because the string is never empty.

### LI-216 — Edit profile unreachable; its insert path would create an orphan advisor
- **Feature:** profile-settings
- **Type:** Data
- **Legacy:** `src/app/(main)/(more)/profile.tsx:89-94`, `src/app/(main)/(more)/edit_profile.tsx`, `src/lib/queries/advisor.ts:36-49`
- **Status:** Unclear

The route exists but the Edit button is commented out. It writes the advisor locally and would sync it up; with no advisor row, a brand-new advisor with no org/unit is inserted and uploaded.

### LI-217 — Help screen orphaned; FAQ entries share one toggle
- **Feature:** profile-settings
- **Type:** UX
- **Legacy:** `src/app/(main)/(more)/help.tsx`, `src/app/(main)/(more)/profile.tsx:90-94`
- **Status:** Unclear

No navigation leads to it; a single toggle state is shared by all FAQ entries.

### LI-218 — About screen shows fake or hardcoded data
- **Feature:** profile-settings
- **Type:** Data
- **Legacy:** `src/app/(main)/(more)/about.tsx:54-68`
- **Status:** Unclear

"Latest version" always equals current; Android min/max (7.0, 12) are hardcoded; support WhatsApp and phone are placeholders ("+57 300 0000").

### LI-219 — Wrong header titles on Profile / About / Help
- **Feature:** profile-settings
- **Type:** UX
- **Legacy:** `src/app/(main)/(more)/about.tsx:46`, `src/app/(main)/(more)/help.tsx:45`, `src/app/(main)/(more)/profile.tsx:68-69`
- **Status:** Unclear

About and Help show "Configuración"; Profile shows "Más".

### LI-220 — Avatar initials fall back to "K M"
- **Feature:** profile-settings
- **Type:** UX
- **Legacy:** `src/components/Profile/index.tsx:25`
- **Status:** Unclear

Placeholder initials show when the advisor has no name, which looks like real data.

### LI-221 — Advisor is the first row without a filter
- **Feature:** profile-settings
- **Type:** Data
- **Legacy:** `src/lib/queries/advisor.ts:7-10`
- **Status:** Unclear

If more than one sales_advisors row syncs, an arbitrary one is shown/edited.

### LI-222 — Advisor data not live
- **Feature:** profile-settings
- **Type:** UX
- **Legacy:** `src/hooks/useAdvisor.ts:7-12`
- **Status:** Unclear

React Query over the local DB without watch; a synced advisor change shows only after refetch/focus.

### LI-223 — More tab renders blank while loading
- **Feature:** profile-settings
- **Type:** UX
- **Legacy:** `src/app/(main)/(tabs)/more.tsx:32`
- **Status:** Unclear

Returns null (white screen) during load; no skeleton.

### LI-224 — work_days JSON.parse unguarded
- **Feature:** profile-settings (Also affects: sales)
- **Type:** Bug
- **Legacy:** `src/lib/queries/units.ts:27`
- **Status:** Unclear

Malformed work_days throws and breaks every unit consumer, unlike payment_frequencies_config which is guarded.

### LI-225 — Language change errors unhandled
- **Feature:** profile-settings (Also affects: app-shell)
- **Type:** Bug
- **Legacy:** `src/i18n/index.ts:89-93`, `src/components/LanguagePicker/index.tsx:24-27`
- **Status:** Unclear

AsyncStorage failures reject without feedback; the preference state was already set optimistically, so UI and storage can diverge.

## offline-sync

### LI-226 — Server-rejected upload batches are silently marked done
- **Feature:** offline-sync (Also affects: sales, pre-sales, collections, operations, cash)
- **Type:** Data
- **Legacy:** `src/lib/powersync/connector.ts:96-107`
- **Status:** Unclear

When upload-data answers 2xx with an `error` field, it is only logged and `transaction.complete()` still runs. The local write (credits, applications, payments, movements) stays in SQLite but never reaches the server, with no user feedback or retry; close-cash then believes everything is synced. Local and server diverge until the server overwrites the row.

### LI-227 — Non-2xx upload-data blocks the whole CRUD queue forever
- **Feature:** offline-sync
- **Type:** Bug
- **Legacy:** `src/lib/powersync/connector.ts:93-95`
- **Status:** Unclear

Any non-2xx (including permanent 4xx validation errors) throws, so the same transaction retries indefinitely and every later write is stuck behind it. No poison-batch handling and no UI.

### LI-228 — First launch of each day blocks on a full sync, forever offline
- **Feature:** offline-sync (Also affects: app-shell)
- **Type:** Bug
- **Legacy:** `src/lib/powersync/system.ts:67-75`, `src/contexts/PowersyncContext.tsx:43-50`
- **Status:** Unclear

If `lastConnected` is not `<token>-<today>`, init waits for the first sync with no timeout, error or skip. On a new day without connectivity (common in rural use) the app stays on "Descargando datos" though valid local data exists, defeating offline-first use.

### LI-229 — Sync init errors only logged; loading screen stays forever
- **Feature:** offline-sync (Also affects: app-shell)
- **Type:** UX
- **Legacy:** `src/contexts/PowersyncContext.tsx:19-29`
- **Status:** Unclear

When init/connect/attachment init rejects (network, credentials, DB), `powersyncReady` never becomes true; endless loading with no message or retry.

### LI-230 — Fake progress bar and static-mutation hack on the sync loading screen
- **Feature:** offline-sync (Also affects: app-shell)
- **Type:** UX
- **Legacy:** `src/components/LoadingScreen/index.tsx:42-53, 55-65`
- **Status:** Unclear

Progress climbs randomly to 80% and stalls, unrelated to sync progress. `_completeProgress` is assigned as a static on the component function and never called (dead code).

### LI-231 — Attachments abandoned after 24 h offline
- **Feature:** offline-sync
- **Type:** Data
- **Legacy:** `src/lib/powersync/system.ts:39-46`
- **Status:** Unclear

Uploads older than 24 h are archived (never uploaded); cache expiry then deletes the local file once >100 synced/archived records exist. A device offline over a day permanently loses photos while *_files rows point to non-existent S3 objects.

### LI-232 — No sync status UI
- **Feature:** offline-sync
- **Type:** UX
- **Legacy:** `src/contexts/PowersyncContext.tsx` (whole; no consumer of PowerSync status anywhere)
- **Status:** Unclear

Users cannot see online state, pending operations, upload errors or last sync time. Only cash close checks the CRUD queue, and it ignores attachments.

### LI-233 — Cash close ignores pending attachment uploads
- **Feature:** offline-sync (Also affects: cash)
- **Type:** Data
- **Legacy:** `src/app/(main)/(more)/close_cash.tsx:108-116`
- **Status:** Unclear

Only the CRUD queue is checked; queued photo uploads can still be pending when the cash closes.

### LI-234 — Credential and upload fetches have no timeout
- **Feature:** offline-sync
- **Type:** Perf
- **Legacy:** `src/lib/powersync/connector.ts:24, 83`
- **Status:** Unclear

Raw fetch without timeout/AbortController; a stalled socket can hang token fetch or uploads (the axios instance's 15 s timeout is not used here).

### LI-235 — Upload uses a possibly expired cached PowerSync token
- **Feature:** offline-sync
- **Type:** Bug
- **Legacy:** `src/lib/powersync/connector.ts:52, 61-63, 87`
- **Status:** Unclear

Upload uses the token cached at the last fetchCredentials; when expired, uploads fail non-2xx and retry until the stream reconnects. Uploads also throw before any credential fetch has happened.

### LI-236 — invalid_token error is caught by its own catch
- **Feature:** offline-sync (Also affects: pairing)
- **Type:** Bug
- **Legacy:** `src/lib/powersync/connector.ts:34-49`
- **Status:** Unclear

`throw new Error("Invalid token")` sits inside the try meant for JSON parse errors; it is logged as a parse error and a generic error is thrown. Works by accident, but classification is lost and a non-JSON body is indistinguishable from an invalid token.

### LI-237 — Attachments readable from a public S3 URL
- **Feature:** offline-sync
- **Type:** Security
- **Legacy:** `src/utils/files.ts:55`, `src/lib/powersync/storage.ts:34-46`
- **Status:** Unclear

Files (customer documents, receipts) are fetched from `${EXPO_PUBLIC_S3_URL}/${file_path}` with no auth; paths are predictable (`org/type/year/filename`).

### LI-238 — File path collisions overwrite S3 objects
- **Feature:** offline-sync
- **Type:** Data
- **Legacy:** `src/utils/files.ts:18-21, 35-37`
- **Status:** Unclear

Path is `<org>/<type>/<year>/<filename>` with filename from the cache URI or `image_<ms>.jpg`; two devices producing the same name overwrite each other, and local copyFile deletes an existing target with the same id.

### LI-239 — isInternetReachable null treated as offline
- **Feature:** offline-sync (Also affects: home, cash, pairing)
- **Type:** Bug
- **Legacy:** `src/hooks/useCash.ts:44-55`, `src/app/(main)/(more)/close_cash.tsx:177-179`
- **Status:** Unclear

These checks require `isInternetReachable` truthy, but it is often null at startup (Android), while `expoConnectivity.ts:10` treats only `false` as offline. The login takes the offline branch and skips the server cash check, so a revoked token (401) goes undetected; cash close can be wrongly blocked.

### LI-240 — SQLCipher compiled in but database not encrypted
- **Feature:** offline-sync
- **Type:** Security
- **Legacy:** `src/lib/powersync/system.ts:19-24`, `package.json:81-83`
- **Status:** Unclear

`op-sqlite.sqlcipher: true` is set but `OPSqliteOpenFactory` gets no `encryptionKey`, so customer and financial data is plaintext while paying SQLCipher's binary-size cost.

### LI-241 — Camera capture has no error handling around permission and launch
- **Feature:** offline-sync
- **Type:** Bug
- **Legacy:** `src/components/ImageUploader/index.tsx:119-133`
- **Status:** Unclear

`takePhoto` has no try/catch around `requestCameraPermissionsAsync`/`launchCameraAsync` (gallery has one), so native errors become unhandled rejections with no feedback. Denied permission shows an Alert with no settings link; `allowsMultipleSelection`/`selectionLimit` have no effect for the camera.

### LI-242 — One failed image discards the whole multi-pick
- **Feature:** offline-sync
- **Type:** UX
- **Legacy:** `src/components/ImageUploader/index.tsx:99-117`
- **Status:** Unclear

Processing is sequential and appends only at the end; one compression failure throws away all successfully compressed images.

### LI-243 — Max image count silently truncates
- **Feature:** offline-sync
- **Type:** UX
- **Legacy:** `src/components/ImageUploader/index.tsx:74-80`
- **Status:** Unclear

Images beyond `max` are dropped without notice; the gallery allows 5 per pick but no total limit otherwise.

### LI-244 — Attachment downloads never triggered
- **Feature:** offline-sync
- **Type:** Perf
- **Legacy:** `src/lib/powersync/attachmentQueue.ts:13-19`
- **Status:** Unclear

onAttachmentIdsChange is empty, so server-side files are never cached locally; every view of a remote file needs the network.

### LI-245 — Unused PowersyncProvider import in root layout
- **Feature:** offline-sync (Also affects: app-shell)
- **Type:** UX
- **Legacy:** `src/app/_layout.tsx:22`
- **Status:** Unclear

Dead import; the provider is mounted only in `(main)/_layout`.

## native/build

### LI-246 — EAS builds always resolve to the staging variant
- **Feature:** native/build
- **Type:** Bug
- **Legacy:** `eas.json:10`, `config/variants.js:23`, `plugins/withAndroidFlavors.js:91-108`
- **Status:** Unclear

No EAS profile sets `env.APP_VARIANT` and `resolveVariant()` defaults to `staging`, so a `production` build gets the staging name, ID and scheme. No per-flavor `gradleCommand` is set, so building both flavors hits the variant guard.

### LI-247 — EAS development profile needs expo-dev-client, which is not installed
- **Feature:** native/build
- **Type:** Bug
- **Legacy:** `eas.json:3`, `package.json:2-62`
- **Status:** Unclear

`developmentClient: true` is set but `expo-dev-client` is not a dependency, so the development build is not a dev client.

### LI-248 — iOS native project is stale and has no variant support
- **Feature:** native/build
- **Type:** Bug
- **Legacy:** `ios/Komerza/Info.plist:22, 25-34, 48-55`, `ios/Komerza.xcodeproj/project.pbxproj:489`
- **Status:** Unclear

The plist has version 1.4.5 (app.json 1.5.0), only the `komerzaapp` scheme and old/default permission strings. Staging and prod would share the NSE bundle ID and app group.

### LI-249 — Android allowBackup=true includes the token and DB in backups
- **Feature:** native/build (Also affects: pairing, offline-sync)
- **Type:** Security
- **Legacy:** `android/app/src/main/AndroidManifest.xml:26`
- **Status:** Unclear

Default `allowBackup` lets the AsyncStorage token, PIN and `powersync.db` into cloud or adb backups; restoring on another device could reuse the device token.

### LI-250 — Unneeded and default-English Android/iOS permissions
- **Feature:** native/build
- **Type:** UX
- **Legacy:** `app.json:10-15, 38-43`, `android/app/src/main/AndroidManifest.xml:9-11, 15`, `ios/Komerza/Info.plist:48-53`
- **Status:** Unclear

READ/WRITE_EXTERNAL_STORAGE, RECORD_AUDIO and SYSTEM_ALERT_WINDOW are declared but unused; iOS camera and microphone strings are English defaults in a Spanish app. Store-review and privacy risk.

### LI-251 — Stale expo-updates meta-data without expo-updates installed
- **Feature:** native/build
- **Type:** Bug
- **Legacy:** `android/app/src/main/AndroidManifest.xml:27-29`
- **Status:** Unclear

Leftover `expo.modules.updates.*` meta-data does nothing but suggests OTA updates exist when they do not.

## collections

### LI-252 — Payment approval lookup ignores `is_used` and the unit
- **Feature:** collections
- **Type:** Bug
- **Legacy:** `src/lib/queries/sales.ts:919-958`
- **Status:** Fixed in v2

`createPayment` matches an `approved` approval by sale and amount (±1) without checking `is_used`, so a used code can approve another payment of the same loan. v2 requires an unused one and marks it used.

### LI-253 — A payment or missed payment silently replaces the cash's other one
- **Feature:** collections
- **Type:** UX
- **Legacy:** `src/lib/queries/sales.ts:960-1007, 1448-1493`
- **Status:** Unclear

Saving a payment deletes the loan's payments and missed payment of the cash (reverting amounts and movements), and a missed payment deletes its payments, with no confirmation. A second partial collection the same day is lost without notice. v2 keeps it as a product decision (see `DESIGN_GAPS.md`).

### LI-254 — Approval code made on the device and not required to save
- **Feature:** collections
- **Type:** Security
- **Legacy:** `src/lib/queries/paymentApprovals.ts:194-236`, `src/lib/queries/sales.ts:919-958`
- **Status:** Fixed in v2

The 4-digit code was random on the device, and a payment past the limit could be saved with no code. v2 lets only the office set the code (server rule) and refuses the save without a valid one.
