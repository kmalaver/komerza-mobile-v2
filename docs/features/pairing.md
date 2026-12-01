# Pairing

## 1. Purpose
Binds a physical device to a business unit. The device derives a stable device PIN and registers itself with the API. An admin approves it in the back office, and the device then receives a long-lived device token. That token authenticates every API call and the sync engine. The same feature handles losing the pairing (unpair).

## 2. Legacy files
- src/app/(pair)/_layout.tsx
- src/app/(pair)/index.tsx
- src/contexts/PairingContext.tsx
- src/services/auth.ts
- src/services/instance.ts
- src/types/auth.d.ts
- src/lib/powersync/connector.ts (token exchange, invalid-token unpair)
- src/lib/powersync/system.ts (disconnect and clear)
- src/app/(main)/_layout.tsx (server-side unpair watcher)
- src/app/(main)/index.tsx (401 → unpair; dead manual unpair UI)
- src/hooks/useCash.ts (401 detection)
- src/constants/settings.tsx (dead logout entry)
- src/components/LanguagePicker/index.tsx (language button on this screen)
- src/i18n/money.ts (reset on unpair)
- src/locales/{es,en,pt-BR}/pair.json, home.json (`access.unpair*`)
- src/constants/config.ts (APP_VERSION)

## 3. Screens
### Pair device (`/(pair)`)
- Shows: a language button (top right), the logo and wordmark, the headline "Control total de tu operación, desde un solo lugar", a card with the instruction text, a primary button, an "O" divider, the hint "Dale este PIN a tu administrador…", the label "PIN del dispositivo" and the first 8 characters of the device PIN in large type. The footer reads "Komerza <version>".
- Button states:
  - Registering (the request is in flight or the PIN is not ready yet): label "Registrando...", disabled.
  - Registered: label "Validar vinculación", enabled. Tapping it checks the pairing status and shows a spinner while loading.
  - Registration failed after retries: label "Reintentar registro", enabled, retries the registration. An error toast "No se pudo registrar el dispositivo. Toca para reintentar." appears.
- Results: not approved yet → warning toast "El dispositivo aún no está vinculado". Request error → error toast "No se pudo validar la vinculación. Intenta nuevamente." Approved → the token is stored and the screen redirects to `/(main)`.
- If already paired, it redirects immediately to `/(main)`.
- Tapping outside dismisses the keyboard. There is no text input.

## 4. Flows
### F1 First pairing
1. On app start, the device PIN is generated or loaded (see PAIR-01..05).
2. `/(pair)` mounts and automatically sends `POST /devices/pair-request {code, brand, model, os}`, with 2 retries and exponential backoff (2 s, 4 s, capped at 8 s).
3. The user reads the 8-character PIN to the admin, who approves the device in the back office.
4. The user taps "Validar vinculación", which sends `POST /devices/pair-status {code}`.
5. `is_paired=false` → warning toast, and the user stays on the screen.
6. `is_paired=true` → the local sync DB is disconnected and cleared, `@auth_token=token` and `@data_unit=JSON(data)` are stored, and the device becomes paired.
7. The redirect to `/(main)` starts the sync engine (app-shell F1), then the access screen opens (auth-pin).

### F2 Unpair (automatic only in the legacy app)
1. Triggers:
   - (a) The current-cash API answers HTTP 401 at login.
   - (b) The sync token endpoint answers `{code: "invalid_token"}`.
   - (c) The local `units.device_synced` goes 1→0 during the session.
2. `@auth_token` and `@data_unit` are removed, the money format resets to COP, and the sync engine runs disconnect-and-clear (the local DB is wiped).
3. The guards redirect to `/(pair)`, and the device PIN stays the same. A new pair-request is sent automatically.

### F3 Manual unpair (exists in legacy but hidden)
- The access screen has a commented-out "Desvincular" button. Its confirm modal title is "Desvincular" with the description "¿Estás seguro? Los datos que no se hayan sincronizado se perderán." and the actions [Desvincular, Cancelar]. Confirming runs F2 step 2. It is not reachable in the current build.

## 5. Spec items
- PAIR-01: The device PIN is stored under `@device_pin`. A stored value longer than 8 characters is reused as-is. (src/contexts/PairingContext.tsx:39-42)
- PAIR-02: On Android, the unique-ID component of the PIN is the platform Android ID. (src/contexts/PairingContext.tsx:44-45)
- PAIR-03: On iOS, the unique-ID component is a random UUID kept under `@device_unique_id`, created once. (src/contexts/PairingContext.tsx:46-53)
- PAIR-04: If no unique ID can be obtained, a random UUID is used. (src/contexts/PairingContext.tsx:54)
- PAIR-05: The PIN is the first 16 hex characters, uppercased, of SHA-256 over `manufacturer-modelId-osBuildId-deviceName-uniqueId` (joined with "-"). It is then persisted. (src/contexts/PairingContext.tsx:56-69)
- PAIR-06: The paired state at start is true if and only if `@auth_token` exists (any non-empty value). (src/contexts/PairingContext.tsx:77-82)
- PAIR-07: While the PIN and token are being read, a full-screen spinner shows and no route renders. (src/contexts/PairingContext.tsx:125)
- PAIR-08: The pairing screen shows only the first 8 characters of the PIN, uppercased. (src/app/(pair)/index.tsx:113)
- PAIR-09: The registration request fires automatically once the PIN is known, with body `{code: <16-char PIN>, brand: <brand or "NotFound">, model: <modelName, else brand, else "NotFound">, os: "<platform> <osVersion or NotFound>"}`. (src/app/(pair)/index.tsx:57-68)
- PAIR-10: Registration retries 2 times with a delay of min(1000·2^attempt, 8000) ms. (src/app/(pair)/index.tsx:69-70)
- PAIR-11: While registration is pending, the button reads "Registrando..." and is disabled. (src/app/(pair)/index.tsx:100-102)
- PAIR-12: When registration has failed (after retries), an error toast shows once per failure, and the button reads "Reintentar registro" and re-sends the registration. (src/app/(pair)/index.tsx:75-79, 99-100)
- PAIR-13: After a successful registration, the button reads "Validar vinculación" and checks the status with `{code: <PIN>}`. (src/app/(pair)/index.tsx:41-47, 100)
- PAIR-14: When the status check returns a falsy `is_paired`, a warning toast "not paired yet" shows and nothing is stored. (src/app/(pair)/index.tsx:45)
- PAIR-15: A network or HTTP error on the status check shows an error toast, and the loading state always clears. (src/app/(pair)/index.tsx:49-54)
- PAIR-16: While the status check runs, the button shows a spinner and is disabled. (src/app/(pair)/index.tsx:101-102)
- PAIR-17: On `is_paired=true`, the local sync DB is cleared first (a failure is ignored), then `@auth_token` = response `token` and `@data_unit` = JSON of response `data` are stored, and the device is marked paired. (src/app/(pair)/index.tsx:46-47; src/contexts/PairingContext.tsx:98-109)
- PAIR-18: A paired device visiting `/(pair)` is redirected to `/(main)`. (src/app/(pair)/index.tsx:81-83)
- PAIR-19: The pairing screen offers a language switch before pairing. (src/app/(pair)/index.tsx:89-91)
- PAIR-20: The pairing screen footer shows "Komerza {APP_VERSION}". (src/app/(pair)/index.tsx:120)
- PAIR-21: Every API request includes the header `X-Device-Token: <@auth_token>` when a token exists. Without a token, the header is omitted. (src/services/instance.ts:18-21)
- PAIR-22: API requests use the base URL `EXPO_PUBLIC_API_URL` and time out after 15000 ms. (src/services/instance.ts:10-15)
- PAIR-23: There is no token refresh: the device token is used until it is revoked. (src/services/instance.ts:17-30)
- PAIR-24: The sync credential exchange sends the stored device token. With no token, it returns no credentials (sync idle). (src/lib/powersync/connector.ts:19-23)
- PAIR-25: An error response from the credential exchange with `code === "invalid_token"` removes `@auth_token` and `@data_unit` and resets the pairing. (src/lib/powersync/connector.ts:34-42; src/contexts/PowersyncContext.tsx:19-21)
- PAIR-26: Any other non-OK credential response throws (sync retries), and the pairing is kept. (src/lib/powersync/connector.ts:47-48)
- PAIR-27: An HTTP 401 from the current-cash check marks the result `unauthorized`. The access screen then resets the pairing and navigates to `/(pair)`. (src/hooks/useCash.ts:57-59; src/app/(main)/index.tsx:122-128)
- PAIR-28: A change of `units.device_synced` from 1 to 0, observed within the same app session, resets the pairing. (src/app/(main)/_layout.tsx:60-72)
- PAIR-29: Resetting the pairing removes `@auth_token` and `@data_unit`, resets money to COP/es-CO, starts disconnect-and-clear of the local DB (not awaited) and sets paired=false. (src/contexts/PairingContext.tsx:111-122)
- PAIR-30: Resetting the pairing keeps `@device_pin`, `@device_unique_id` and `@app_language`. (src/contexts/PairingContext.tsx:113)
- PAIR-31: Resetting the pairing clears the cached notification inbox, its read IDs and its cursor. (src/contexts/NotificationsContext.tsx:191-196)
- PAIR-32: The advisor ID used to stamp local writes is read from `@data_unit.advisor_id` (pairing-time snapshot). (src/lib/queries/sales.ts:517-518; src/lib/queries/cash.ts:78-79; src/lib/queries/files.ts:46-47)

## 6. Data
- API:
  - `POST /devices/pair-request` body `{brand: string, code: string, model: string, os: string}`. The response body is unused.
  - `POST /devices/pair-status` body `{code: string}`. Response `{is_paired: boolean, token?: string, data?: {advisor_id, …unit info}}`.
  - `POST /powersync/token` body `{token, app_version, locale}` → `{power_sync_url, power_sync_token}`, or error `{code: "invalid_token"}`.
  - Every axios call carries the headers `X-Device-Token` and `Accept-Language`.
- Query keys: `["request_pairing", devicePin]`.
- AsyncStorage: `@device_pin` (16 hex chars), `@device_unique_id` (iOS UUID), `@auth_token`, `@data_unit` (JSON; `advisor_id` is consumed), `lastConnected`.
- Local tables: `units.device_synced` (watched). The whole DB is cleared on pair and on unpair.

## 7. Offline / connectivity behavior
- Pairing requires the network: registration and status check are online only. Registration retries twice, then offers a manual retry. Status errors show a toast.
- Unpair triggers (a) and (b) need the network. Trigger (c) arrives through sync.
- Unpair wipes local unsynced data with no check and no warning (in the automatic paths).

## 8. Native / Expo touchpoints
expo-device (brand, modelName, manufacturer, modelId, osBuildId, deviceName, osVersion), expo-application (Android ID), expo-crypto (SHA-256, randomUUID), AsyncStorage, OneSignal login with the device PIN.

## 9. Open questions
- How does the back office match the 8-character displayed PIN against the 16-character registered code?
- Should v2 offer a user-initiated unpair (with an unsynced-data check)? The legacy UI is commented out.
- Should approval be auto-detected (polling or push) instead of requiring a tap on "Validar"?
- What exactly is in the `pair-status` `data` object besides `advisor_id`, and should it be refreshed after pairing?
- Should unpair block or warn when the upload queue is non-empty?
- Should a 401 from any endpoint (not only current-cash) unpair?
- Should the iOS PIN survive a reinstall (Keychain)?
