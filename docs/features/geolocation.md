# Geolocation (georreferenciación of operations)

## 1. Purpose
Record where the phone was when a credit (sale), loan application (presale), payment or missed payment (unpayment) was created, according to a per-organization policy (off / optional / required). The location is decided entirely on the phone; the server never rejects an operation because of its location.

## 2. Legacy files
- src/features/geolocation/index.ts
- src/features/geolocation/composition.ts
- src/features/geolocation/domain/types.ts
- src/features/geolocation/domain/rules.ts
- src/features/geolocation/domain/rules.test.ts
- src/features/geolocation/application/ports.ts
- src/features/geolocation/application/locator.ts
- src/features/geolocation/application/locator.test.ts
- src/features/geolocation/application/refreshPolicy.ts
- src/features/geolocation/infrastructure/http/policyApi.ts
- src/features/geolocation/infrastructure/http/policyApi.test.ts
- src/features/geolocation/infrastructure/cache/asyncStorageStores.ts
- src/features/geolocation/infrastructure/location/expoLocationProvider.ts
- src/features/geolocation/presentation/GeolocationProvider.tsx
- src/features/geolocation/presentation/GeolocationDialogs.tsx
- src/features/geolocation/presentation/LocationChip.tsx
- src/features/geolocation/presentation/useOperationLocation.ts
- src/lib/queries/geoEvents.ts
- src/lib/queries/sales.ts (createSale ~555-630, createPresale ~725-750, createPayment ~960-1060, createUnpayment ~1480-1510: consumers)
- src/lib/powersync/schema.ts:545-561, 607 (geo_events table, insert-only)
- src/app/(main)/_layout.tsx:13-46 (provider mount)
- src/app/(main)/(sales)/create_sale.tsx:71, 187, 229, 498 (consumer)
- src/app/(main)/(collection)/pay.tsx:69, 139, 345 (consumer)
- src/app/(main)/(collection)/unpay.tsx:53, 111, 214 (consumer)
- src/services/instance.ts (HTTP client with X-Device-Token / Accept-Language)
- src/locales/{es,en,pt-BR}/geolocation.json
- app.json:56-62 (expo-location plugin, when-in-use only)

## 3. Screens
The feature has no route of its own. It contributes three UI pieces to the operation screens (create sale / presale, pay, unpay):

**Location chip** (inline on operation screens)
- Hidden when the mode for that operation is off.
- States: searching (spinner, neutral), ready (accuracy in meters, rounded; success if within max accuracy, otherwise warning — or error when required), ready without accuracy, failed (denied / services off / unavailable / error; warning, or error when required).
- When the mode is required, the text gets a "· required" suffix.
- Accessibility: announced politely as a live region.

**Explanation dialog** (global modal)
- Shown at most once per install, before the OS permission prompt. Title, body explaining the org records where credits/collections happen and that location is used only while the app is in use.
- Actions: Continue (goes to OS prompt), Not now (skips OS prompt). Dismissing = Not now.

**Blocked dialog** (global modal, only in required mode)
- Title "Location needed", body = reason text + operation-specific consequence.
- Reasons: denied, services_off, unavailable, error, low_accuracy, mocked.
- Actions: Retry (primary; shows "Searching…" and disabled while retrying), Open settings / Enable location (label "Enable location" when reason = services_off), Cancel (disabled while retrying). Dismiss = Cancel unless retrying.

## 4. Flows

**F1 — App start / policy load**
1. Main layout mounts the geolocation provider once (after pairing, inside PowerSync/cash/identity providers).
2. Cached policy is read from storage and applied immediately (null = off).
3. A background refresh hits `GET /geo/mobile/policy`; on success the cache is replaced and applied.
4. Each time the app returns to foreground, refresh again if >= 10 min since the last attempt.

**F2 — Operation screen focus (warm-up)**
1. Screen gains focus; mode for its operation kind computed from the policy.
2. If mode != off: run "prepare" (single-flight).
3. If OS permission undetermined, can still ask, and explanation never shown: mark explanation as shown, show explanation dialog; if Continue, wait for modal to settle (iOS 450 ms / Android 80 ms) then show OS prompt.
4. If permission not granted → chip "denied". If location services off → chip "services off".
5. Otherwise start a high-accuracy fix in the background → chip "searching" then "ready ±N m" (or "unavailable" on failure if no previous fix).

**F3 — Confirm operation (acquire)**
1. User confirms the operation (form valid, confirmation modal accepted).
2. If mode off → proceed with no location (write identical to no-feature).
3. Otherwise capture: wait for any pending prepare; re-check permission + services; use warmed fix if fresh; else wait up to 8 s for a new fix; else use OS last-known fix if not older than max_fix_age_s; else unavailable.
4. Evaluate the capture against the policy and mode.
5. Optional: always proceed with the record.
6. Required and valid: proceed with the record.
7. Required and invalid: close screen modals (`onPresent`), wait modal-settle time, show blocked dialog.
   - Cancel → operation not saved, user stays on screen.
   - Retry → dialog shows retrying; if reason = denied, request OS permission again; loop to step 3.
   - Open settings → opens location settings (Android, services_off) or app settings; dialog stays.
8. On proceed, the operation is written locally with `geo`; inside the same DB transaction a `geo_events` row is inserted; latitude/longitude also copied to the operation's own columns (cash movement for sale, payment movement, unpayment row).
9. Navigation after success is the operation screen's own (sale → sale_details with `saleID`; presale → sales tab; pay → its success navigation; unpay → back).

## 5. Spec items

### Policy & mode
- GEO-01: With no cached policy, mode is `off` for every operation. `src/features/geolocation/domain/rules.ts:16-17`
- GEO-02: With `enabled=false`, mode is `off` regardless of `sales_mode`/`collections_mode`. `src/features/geolocation/domain/rules.ts:17`
- GEO-03: `sale` and `presale` use `sales_mode`; `payment` and `unpayment` use `collections_mode`. `src/features/geolocation/domain/rules.ts:18`
- GEO-04: A mode value outside `off|optional|required` is treated as `off`. `src/features/geolocation/domain/rules.ts:7,19`
- GEO-05: `max_accuracy_m` is used only if finite and within 10..1000 inclusive; otherwise default 100 m. `src/features/geolocation/domain/rules.ts:9,23-26`
- GEO-06: `max_fix_age_s` is used only if finite and within 0..900 inclusive; otherwise default 120 s. `src/features/geolocation/domain/rules.ts:10,29-32`
- GEO-07: Policy API: `GET /geo/mobile/policy`; a body whose `enabled` is not a boolean is treated as "no policy" (null). `src/features/geolocation/infrastructure/http/policyApi.ts:13-14,24-26`
- GEO-08: Policy API: HTTP 404 is treated as "server without feature" → null (off) and saved to cache. `src/features/geolocation/infrastructure/http/policyApi.ts:17`, `application/refreshPolicy.ts:9`
- GEO-09: Policy API: network error, timeout or 5xx keeps the previously cached policy unchanged. `src/features/geolocation/application/refreshPolicy.ts:7-12`, `policyApi.ts:18`
- GEO-10: Cached policy is bound to the device token (fingerprint of `@auth_token`); after re-pairing with a different token the cached policy reads as null until refreshed. `src/features/geolocation/infrastructure/cache/asyncStorageStores.ts:22-28,41`
- GEO-11: Storage read/parse failure of the cached policy yields null (off), never throws. `src/features/geolocation/infrastructure/cache/asyncStorageStores.ts:42-44`
- GEO-12: Cached policy is applied immediately on mount, before any network request completes. `src/features/geolocation/presentation/GeolocationProvider.tsx:67`
- GEO-13: Policy refresh runs on mount and on every return to foreground, throttled to one attempt per 10 minutes (throttle counts attempts, not successes). `src/features/geolocation/presentation/GeolocationProvider.tsx:35,68-77`

### Permission & warm-up
- GEO-14: Nothing touches the location module, asks for permission or shows UI while mode is off for the screen's operation. `src/features/geolocation/presentation/useOperationLocation.ts:53,60,67`; `composition.ts:39-51`
- GEO-15: On screen focus with mode != off, prepare is triggered; concurrent prepares share one in-flight run. `src/features/geolocation/presentation/useOperationLocation.ts:58-62`; `application/locator.ts:136-143`
- GEO-16: Explanation dialog is shown only if OS permission is `undetermined`, the OS can still ask, and it was never shown before on this install; it is marked as shown before being displayed. `src/features/geolocation/application/locator.ts:110-111`
- GEO-17: Explanation "Not now" (or dismiss) skips the OS prompt and leaves state `failed: denied`. `src/features/geolocation/application/locator.ts:112-116`; `locator.test.ts:62-73`
- GEO-18: Explanation "Continue" shows the OS prompt after a modal-settle delay (iOS 450 ms, Android 80 ms). `src/features/geolocation/presentation/GeolocationProvider.tsx:33,99-105`
- GEO-19: Explanation-shown flag persists under `@geolocation_permission_explained` = `"1"`; if storage write fails it is still remembered for the session. `src/features/geolocation/infrastructure/cache/asyncStorageStores.ts:13,58-80`
- GEO-20: Permission not granted → state `failed: denied`; granted but location services off → `failed: services_off`; no fix is requested in either case. `src/features/geolocation/application/locator.ts:101-105,114-118`; `locator.test.ts:84-89`
- GEO-21: Only one fix request runs at a time; a second request joins the pending one. `src/features/geolocation/application/locator.ts:79-80`
- GEO-22: Fix request sets state `searching` only when no previous fix exists; success sets `ready` with accuracy; failure sets `failed: unavailable` only when no previous fix exists. `src/features/geolocation/application/locator.ts:81-92`
- GEO-23: Fix requests use high accuracy and never show the OS "improve accuracy" dialog. `src/features/geolocation/infrastructure/location/expoLocationProvider.ts:36-41`
- GEO-24: Any exception during prepare yields state `failed: error`, never throws. `src/features/geolocation/application/locator.ts:120-123`; `locator.test.ts:125-135`

### Capture
- GEO-25: Capture waits for an in-flight prepare (so an explanation still on screen counts) before checking permission. `src/features/geolocation/application/locator.ts:148`
- GEO-26: Capture re-checks permission and services; on failure returns a no-coordinate capture with status `denied` / `services_off`. `src/features/geolocation/application/locator.ts:149-153`
- GEO-27: A warmed fix is reused if its age <= max_fix_age_s (boundary inclusive); no new request is made. `src/features/geolocation/application/locator.ts:154`; `domain/rules.ts:35-39`; `locator.test.ts:51-60`
- GEO-28: A stale warmed fix triggers a new fix request. `locator.test.ts:91-100`; `locator.ts:156`
- GEO-29: Capture waits at most 8000 ms for a new fix. `src/features/geolocation/application/locator.ts:16,156`; `locator.test.ts:119-123`
- GEO-30: If no fix arrives in time and max_fix_age_s > 0, OS last-known position not older than max_fix_age_s is used (requested with maxAge = max_fix_age_s*1000 and re-checked for freshness). `src/features/geolocation/application/locator.ts:159-162`; `locator.test.ts:102-109`
- GEO-31: With max_fix_age_s = 0, last-known position is never consulted. `src/features/geolocation/application/locator.ts:159`; `locator.test.ts:114-116`
- GEO-32: No fix and no fresh last-known → capture `unavailable`, state `failed: unavailable`. `src/features/geolocation/application/locator.ts:163-164`
- GEO-33: Any exception during capture returns status `error` (no coordinates); never throws. `src/features/geolocation/application/locator.ts:165-168`
- GEO-34: `isFresh` returns false for a null timestamp or unparsable date. `src/features/geolocation/domain/rules.ts:35-39`
- GEO-35: `is_mocked` is true only when the OS flags the fix as mocked (Android); iOS always false. `src/features/geolocation/infrastructure/location/expoLocationProvider.ts:22-23`
- GEO-36: `captured_at` is the fix's own OS timestamp as ISO string (not the time of the operation). `src/features/geolocation/infrastructure/location/expoLocationProvider.ts:24`

### Evaluation
- GEO-37: A capture with status ok but non-finite latitude/longitude is stored as status `error` with all coordinates, accuracy and captured_at null. `src/features/geolocation/domain/rules.ts:41-55`; `rules.test.ts:92-95`
- GEO-38: Non-ok captures always store null coordinates/accuracy/captured_at, keeping their status. `src/features/geolocation/domain/rules.ts:47-54`
- GEO-39: Optional mode always allows the operation (including denied/services_off/unavailable/error). `src/features/geolocation/domain/rules.ts:70-73`; `rules.test.ts:80-85`
- GEO-40: Optional mode: a fix with accuracy > max_accuracy_m is stored as `low_accuracy` with its coordinates. `src/features/geolocation/domain/rules.ts:71`; `rules.test.ts:74-78`
- GEO-41: Optional mode: a fix with null accuracy stays `ok`. `src/features/geolocation/domain/rules.ts:71`
- GEO-42: Optional mode: mocked fixes are recorded as-is (`ok`, is_mocked=1) even when reject_mocked = true. `rules.test.ts:87-90`
- GEO-43: Required mode: no fix blocks with reason equal to the capture status. `src/features/geolocation/domain/rules.ts:75-78`; `rules.test.ts:103-107`
- GEO-44: Required mode: accuracy > max_accuracy_m OR null accuracy blocks with reason `low_accuracy`; accuracy == max is accepted. `src/features/geolocation/domain/rules.ts:68,79`; `rules.test.ts:99-112`
- GEO-45: Required mode: a mocked fix blocks with reason `mocked` only if reject_mocked = true. `src/features/geolocation/domain/rules.ts:80`; `rules.test.ts:114-120`
- GEO-46: Accuracy check takes precedence over mock check in required mode. `src/features/geolocation/domain/rules.ts:79-80`

### Acquire / dialogs
- GEO-47: Acquire with mode off resolves immediately `proceed: true` with no geo. `src/features/geolocation/presentation/useOperationLocation.ts:66-67`
- GEO-48: A second acquire while one is running resolves `proceed: false` (double-tap guard). `src/features/geolocation/presentation/useOperationLocation.ts:68`
- GEO-49: While acquiring, `acquiring=true` is exposed so the screen can show a loading button. `src/features/geolocation/presentation/useOperationLocation.ts:70,79`
- GEO-50: If the policy becomes null during acquire, proceed without geo. `src/features/geolocation/presentation/GeolocationProvider.tsx:114-116`
- GEO-51: On the first block, `onPresent` callback is invoked (screens close their confirmation modals) and the dialog appears after modal-settle delay. `src/features/geolocation/presentation/GeolocationProvider.tsx:122-126`; `create_sale.tsx:187,229`
- GEO-52: Blocked dialog Cancel resolves `proceed: false`; nothing is written. `src/features/geolocation/presentation/GeolocationProvider.tsx:128`
- GEO-53: Blocked dialog Retry disables Retry and Cancel and labels Retry "Searching…" while capturing again. `src/features/geolocation/presentation/GeolocationProvider.tsx:129`; `GeolocationDialogs.tsx:33-47`
- GEO-54: Retry with reason `denied` asks the OS permission again (only if the OS can still ask). `src/features/geolocation/presentation/GeolocationProvider.tsx:130`; `application/locator.ts:171-182`
- GEO-55: Blocked dialog cannot be dismissed while retrying; otherwise dismiss = Cancel. `src/features/geolocation/presentation/GeolocationDialogs.tsx:50`
- GEO-56: Settings button: reason `services_off` on Android opens system Location settings, falling back to app settings if unavailable; every other case opens app settings; errors are swallowed. `src/features/geolocation/infrastructure/location/expoLocationProvider.ts:50-60`; `locator.ts:184-190`
- GEO-57: Settings button label is "Enable location" for services_off, "Open settings" otherwise. `src/features/geolocation/presentation/GeolocationDialogs.tsx:39`
- GEO-58: Blocked dialog body = reason text + consequence text for the operation kind. `src/features/geolocation/presentation/GeolocationDialogs.tsx:30`; `locales/es/geolocation.json`
- GEO-59: An unexpected error inside acquire → required: `proceed: false`; optional: proceed without geo. `src/features/geolocation/presentation/useOperationLocation.ts:73-76`
- GEO-60: The blocked dialog is hidden when acquire ends, whatever the outcome. `src/features/geolocation/presentation/GeolocationProvider.tsx:132-134`

### Chip
- GEO-61: Chip is null when mode is off. `src/features/geolocation/presentation/useOperationLocation.ts:85-96`; `LocationChip.tsx:25`
- GEO-62: Chip `ready` is "precise" when accuracy is null or <= max_accuracy_m; precise → success tone, else warning (optional) / error (required). `src/features/geolocation/presentation/useOperationLocation.ts:89`; `LocationChip.tsx:33`
- GEO-63: Chip shows accuracy rounded to whole meters; without accuracy shows "Location ready". `src/features/geolocation/presentation/LocationChip.tsx:34-37`
- GEO-64: Chip failed state uses warning tone in optional mode, error tone in required mode; idle maps to searching. `src/features/geolocation/presentation/LocationChip.tsx:38-41`; `useOperationLocation.ts:93-95`
- GEO-65: Required mode appends " · required" to the chip text. `src/features/geolocation/presentation/LocationChip.tsx:56`

### Persisted record
- GEO-66: When geo is present, one `geo_events` row is inserted in the same local transaction as the operation (uuidv7 id; event_type; ref_id = created row id; sale_id = sale id for sale/payment/unpayment, null for presale; customer_id; org_id; unit_id; advisor_id; status; lat/lng; accuracy_m; is_mocked 0/1; captured_at; occurred_at). `src/lib/queries/geoEvents.ts:35-53`; `sales.ts:615-627,736-747,1044-1055,1496-1507`
- GEO-67: `occurred_at` = the operation's created_at for sales; device time at insert otherwise. `src/lib/queries/geoEvents.ts:52`; `sales.ts:626`
- GEO-68: A failure inserting the geo_events row is logged and swallowed; the operation is still saved. `src/lib/queries/geoEvents.ts:54-56`
- GEO-69: Without geo (mode off) no geo_events row is written. `src/lib/queries/sales.ts:615,736,1044,1496`
- GEO-70: Latitude/longitude are copied to the operation's own latitude/longitude columns only when both are non-null. `src/lib/queries/geoEvents.ts:26-29`; `sales.ts:571,967,1490`
- GEO-71: geo_events is insert-only: uploaded, never kept/queried locally. `src/lib/powersync/schema.ts:541-561,607`
- GEO-72: Location acquisition happens after form validation and file processing, right before the local write. `src/app/(main)/(collection)/pay.tsx:137-141`; `create_sale.tsx:186-188`

## 6. Data
- Local tables written: `geo_events` (insert-only; columns id, org_id, unit_id, advisor_id, event_type [sale|presale|payment|unpayment], ref_id, sale_id, customer_id, status [ok|low_accuracy|denied|services_off|unavailable|error], latitude, longitude, accuracy_m, is_mocked 0/1, captured_at, occurred_at). Also lat/lng into `unit_cash_movements` (sale & payment movements) and `sale_unpayments`.
- API: `GET /geo/mobile/policy` (headers X-Device-Token, Accept-Language) → `{ enabled: boolean, sales_mode: Mode, collections_mode: Mode, max_accuracy_m: number, max_fix_age_s: number, reject_mocked: boolean }`. 404 = feature absent.
- Query keys: none (not React Query).
- AsyncStorage: `@geolocation_policy` (`{ device: <fingerprint>, policy: Policy|null }`), `@geolocation_permission_explained` (`"1"`), reads `@auth_token` for fingerprint.

## 7. Offline / connectivity behavior
- Policy decisions never wait for the network: cached policy is used; offline refresh failures keep it.
- Location capture is fully on-device (GPS / last-known); no network needed.
- The geo_events row travels with the operation's PowerSync transaction, uploaded when connectivity returns.
- First launch after pairing with no network: policy is null → feature behaves as off until a refresh succeeds.

## 8. Native / Expo touchpoints
- expo-location (foreground only; lazy-loaded so the native module is untouched with the feature off): getForegroundPermissionsAsync, requestForegroundPermissionsAsync, hasServicesEnabledAsync, getCurrentPositionAsync(High, mayShowUserSettingsDialog=false), getLastKnownPositionAsync.
- app.json: when-in-use permission string only; background location disabled on both platforms.
- Linking.openSettings; Android intent `android.settings.LOCATION_SOURCE_SETTINGS`.
- AppState listener for foreground refresh.

## 9. Open questions
- Should "Not now" on the explanation permanently suppress the prompt in optional mode? Today the OS prompt is never shown again by warm-up; only required-mode Retry asks.
- Should the locator state reset when a screen loses focus or the user returns from Settings? A `failed: denied` chip stays until next focus/capture.
- A warmed fix makes the chip say "ready" indefinitely even after it goes stale; is that intended?
- Policy refresh throttle counts failed attempts; should a failed refresh retry sooner?
- Should the explanation-shown flag be tied to the device token like the policy (re-pairing to a different org)?
- Is mock detection on iOS required (currently never flagged)?
- Server-side: are org_id/unit_id/advisor_id in geo_events overwritten from the token (comment in schema says yes)? If so, should the client still send them?
