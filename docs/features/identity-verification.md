# Identity verification

## 1. Purpose

A per-organization gate that verifies a customer's identity: a document photo and/or a selfie captured with the Didit SDK. It runs before a new customer is created (verify-first), right after a customer is created, or before a credit, depending on the organization's cached policy. When the feature is off it resolves at once, with no network and no UI.

## 2. Legacy files

- `src/features/identity-verification/index.ts`: public API
- `src/features/identity-verification/composition.ts`: wiring of adapters
- `src/features/identity-verification/domain/types.ts`, `domain/rules.ts`, `domain/rules.test.ts`, `domain/errors.ts`
- `src/features/identity-verification/application/ports.ts`, `ensureVerified.ts`, `ensureVerified.test.ts`, `verifyNewCustomer.ts`, `verifyNewCustomer.test.ts`
- `src/features/identity-verification/infrastructure/cache/asyncStoragePolicyStore.ts`
- `src/features/identity-verification/infrastructure/connectivity/expoConnectivity.ts`
- `src/features/identity-verification/infrastructure/http/verificationApi.ts`, `verificationApi.test.ts`
- `src/features/identity-verification/infrastructure/local/powersyncLocalCustomers.ts`
- `src/features/identity-verification/infrastructure/provider/diditProvider.ts`
- `src/features/identity-verification/infrastructure/sync/powersyncPendingSync.ts`
- `src/features/identity-verification/presentation/IdentityGateProvider.tsx`, `GateScreen.tsx`, `useIdentityGate.ts`, `useNewCustomerVerification.ts`, `view.ts`
- Mount point: `src/app/(main)/_layout.tsx:15-18,34-47`
- Consumers: `src/app/(main)/(sales)/new_client.tsx` (verify-first and post-create), `src/app/(main)/(sales)/create_sale.tsx:250-266` (trigger `credit`)
- `src/services/instance` (axios, which adds the device token and Accept-Language), `src/i18n` (`currentLanguage`)
- `src/locales/<lng>/verification.json`
- `app.json` (Didit plugin, NFC disabled; CAMERA permission), `package.json` (`@didit-protocol/sdk-react-native` 4.15.2)

## 3. Screens

There is no route. A single full-screen modal (fade) sits above the whole app and shows one of these views.

- **Hidden**: nothing is shown.
- **Progress**: a spinner and one of these texts:
  - `checking`: "Checking the customer's verification…"
  - `syncing`: "Sending pending data to the server…"
  - `starting`: "Preparing the verification…"
  - `processing`: "Confirming the result…"
- **Consent**:
  - Title: "Verify customer identity", or "Liveness check" for a reauth.
  - Intro text that depends on the checks: document + selfie, document only, or selfie only.
  - A "why" text per moment (`customer_created`, `credit`, `new_customer`).
  - A steps card listing the document photo (unless reauth or liveness only), the selfie (unless identity only) and lighting tips.
  - A checkbox "The customer authorizes the verification" with the biometric consent text, which names Didit.
  - "Start" is disabled until the box is checked.
  - The secondary button is "Verify later" for `customer_created`, "Cancel" for `new_customer` and "Not now" for `credit`.
- **Result**:
  - `verified`: success icon, "Identity verified". It closes automatically after 1.2 s and has no buttons.
  - `declined`: a localized reason (document_mismatch, document_rejected, document_expired, liveness_failed, face_mismatch, otherwise a generic one) plus a consequence per moment. Buttons: "Retry" and a give-up button ("Continue unverified" at creation, otherwise "Cancel").
  - `in_review`: a body that depends on the moment and the fallback. A single button: "Continue" (at creation, or when presale is allowed) or "Understood".
  - `camera_denied`: "Retry", "Open settings" (OS app settings) and the give-up button.
  - `incomplete`: "It closed before finishing" plus a consequence per moment. Buttons: "Retry" and the give-up button.
- **Unavailable**:
  - Body: the server message, or a generic text, plus a consequence that depends on the moment and the fallback.
  - Buttons: "Retry", plus:
    - at creation: "Continue unverified";
    - when the fallback allows presale: "Continue as application" (or "Continue unverified" for `new_customer`) and "Cancel";
    - otherwise: "Cancel" only.
- **Android back**:
  - consent: the same as refusing;
  - non-verified result: the same as close;
  - unavailable: "continue" at `customer_created`, otherwise "cancel";
  - progress and verified: ignored.

## 4. Flows

### 4.1 Gate for an existing customer (`customer_created` after saving, or `credit`)
1. The caller asks the gate with `{customerId, trigger}` and an optional `onPresent` callback.
2. If another gate run is in progress, the result is `cancelled` at once.
3. Read the cached policy. If the policy cannot require a verification for this trigger, the result is `not_required` (no UI, no network).
4. Call `onPresent` (for example to close the caller's modals) and wait for the modal to settle (450 ms on iOS, 80 ms on Android).
5. Progress `checking`. If the provider is not configured on the server, or the device is offline, the gate is unavailable (see 4.3).
6. If the local upload queue has pending changes, show progress `syncing` and wait up to 30 s for the upload. If it does not finish, the gate is unavailable.
7. POST `/requirement`. A requirement of `none` gives `not_required`.
8. Consent screen. Refusing gives `cancelled`.
9. Progress `starting`, then POST `/start-session` with the consent. If `required` is false, the result is `not_required`. If the server's requirement differs from the one consented to (kind or checks), ask consent again with the real requirement.
10. Hide the modal and wait for it to settle, then open the Didit capture.
11. A network failure inside the capture makes the gate unavailable.
12. Progress `processing`, then POST `/refresh-session`. After a completed capture, poll while the outcome is `pending`, with waits of 1, 1.5, 2, 3, 4, 5, 5, 8, 10, 10 and 10 s (about 60 s in total).
13. Map the outcome to a screen and a result (IDV-20..IDV-29). "Retry" goes back to step 9 with a new session.
14. Close the modal and return the status to the caller.

### 4.2 Verify-first (new customer, before creating it)
1. The new-customer screen asks whether verify-first is active. The answer comes from the cached policy (`enabled && on_customer_creation`). It is null while being read.
2. The advisor submits a document, and the app calls verify with that document.
3. If another run is busy, the result is `cancelled`. If the policy cannot require a verification at creation, the result is `not_required`.
4. Normalize the document and search the local customers. On a match the result is `existing` (no UI, no network).
5. Open the modal. Progress `checking`, then check that the gate is reachable (same as 4.1 step 5).
6. POST `/lookup` with the document as typed. When the endpoint is missing (older API) the result is `not_required`.
7. If the match is `this_unit`, or the requirement is `none`, no capture happens. The result is computed from the lookup (IDV-41..IDV-44).
8. Otherwise, set the customer to the reserved id and run consent, capture and result as in 4.1 steps 8–13. The screens talk about the `new_customer` moment, and the server sees trigger `customer_created`.
9. Map the result to `existing`, `verified` (with the identity read), `unverified` (with the reserved id, or null, and `asPresale`), `blocked` or `cancelled`.

### 4.3 Unavailable fallback
1. Any error classified as unavailable or other (including offline, timeout, 5xx/408/429, provider down or not configured, and a sync timeout) shows the Unavailable screen with the organization's `when_unavailable` fallback.
2. Retry re-runs the whole attempt from `checking`.
3. Continue returns `allow_as_presale` when the fallback allows presale, otherwise `blocked`.
4. Cancel returns `cancelled`.
5. Errors classified as disabled or not_supported refresh the policy in the background and return `not_required`.

### 4.4 Policy refresh
1. When the provider mounts, and whenever the app returns to the foreground, the app GETs `/policy`, at most once every 10 minutes.
2. On success the policy is saved, tagged with a fingerprint of the device token.
3. Disabled or not_supported saves a null policy (feature off). Unavailable keeps the last policy silently. Other errors keep it and log a warning.

## 5. Spec items

### Policy rules
- **IDV-01**: With no policy, or `enabled = false`, no trigger requires a verification. `domain/rules.ts:16-17`, `domain/rules.test.ts:20-25`
- **IDV-02**: At `customer_created`, a verification may be required only when `on_customer_creation` is true. `domain/rules.ts:18`, `domain/rules.test.ts:27-30`
- **IDV-03**: At `credit`, a verification may be required when `on_credit_if_unverified` is true, or `reauth_mode != "off"`, or `identity_validity_days > 0`. With all three off, it is not required. `domain/rules.ts:19`, `domain/rules.test.ts:32-38`
- **IDV-04**: When the policy cannot require a verification, the gate returns `not_required` without opening UI, checking connectivity or calling the API. `application/ensureVerified.ts:45-46`, `ensureVerified.test.ts:121-133`
- **IDV-05**: Verify-first is active exactly when `enabled && on_customer_creation` holds for the cached policy. A failure to read the cache counts as inactive. `presentation/IdentityGateProvider.tsx:132`, `presentation/useNewCustomerVerification.ts:20-28`

### Document normalization
- **IDV-06**: To normalize a document, convert it to upper case, keep only Unicode letters and digits, and strip leading zeros. Examples: "1.023.456-7" becomes "10234567", " 0001023456 " becomes "1023456", "gola900517hdfrpn09" becomes "GOLA900517HDFRPN09", "Ñ-12" becomes "Ñ12", "-. 000" becomes "", and null becomes "". `domain/rules.ts:26-31`, `domain/rules.test.ts:56-67`

### Gate results
- **IDV-07**: The caller may continue only on `not_required`, `verified` or `allow_as_presale`. It must stop on `blocked` or `cancelled`. `domain/rules.ts:39-41`, `domain/rules.test.ts:47-53`
- **IDV-08**: The fallback `allow_as_presale` maps to status `allow_as_presale`. The fallback `block` maps to `blocked`. `domain/rules.ts:34-36`, `domain/rules.test.ts:42-45`
- **IDV-09**: A second gate or verify call while one is running returns `cancelled` immediately. `presentation/IdentityGateProvider.tsx:112,134`
- **IDV-10**: An unexpected exception inside the gate hides the modal and returns `cancelled`, so the advisor is never stuck. `presentation/IdentityGateProvider.tsx:117-121,139-143`
- **IDV-11**: The caller's `onPresent` runs before the first gate screen. Then the gate waits 450 ms on iOS or 80 ms on Android. `presentation/IdentityGateProvider.tsx:34,86-89`

### Reachability and sync
- **IDV-12**: When the policy says `configured = false`, the attempt fails as unavailable before any API call. `application/ensureVerified.ts:127-132`, `ensureVerified.test.ts:338-343`
- **IDV-13**: When connectivity is clearly false (`isConnected === false` or `isInternetReachable === false`), the attempt fails as unavailable. Unknown (null) counts as online, and an error reading the network state also counts as online. `infrastructure/connectivity/expoConnectivity.ts:6-14`
- **IDV-14**: When local changes are pending upload, the gate shows `syncing` and waits up to 30 000 ms, polling every 500 ms. It then continues with `checking`. A timeout fails as unavailable. `application/ensureVerified.ts:37,139-145`, `infrastructure/sync/powersyncPendingSync.ts:7,20-27`, `ensureVerified.test.ts:230-236,345-352`
- **IDV-15**: An error reading the upload queue counts as "nothing pending". `infrastructure/sync/powersyncPendingSync.ts:10-16`

### Requirement, consent, session
- **IDV-16**: A requirement of kind `none` from `/requirement` returns `not_required` without showing consent. `application/ensureVerified.ts:147-148`, `ensureVerified.test.ts:136-142`
- **IDV-17**: The consent "Start" button is enabled only after the authorization checkbox is ticked. The box resets every time the consent view changes. `presentation/GateScreen.tsx:75-76,129`
- **IDV-18**: Refusing consent returns `cancelled`, and no session is started. `application/ensureVerified.ts:154-155`, `ensureVerified.test.ts:223-228`
- **IDV-19**: The consent sent to `/start-session` contains `accepted: true`, `given_at` (ISO time of the first acceptance, reused on retries) and `text_version` = `"2026-11-14"`, plus the app language. `application/ensureVerified.ts:156,167-172`, `domain/rules.ts:58`, `infrastructure/http/verificationApi.ts:101-112`
- **IDV-20**: When `/start-session` answers `required: false`, the gate returns `not_required` (for example, verified a moment ago). `application/ensureVerified.ts:173`, `ensureVerified.test.ts:308-314`
- **IDV-21**: When `/start-session` returns a requirement whose kind or checks differ from the one consented to, consent is asked again with the new requirement before the camera. Refusing returns `cancelled` and the camera never opens. On retry, the same requirement is not asked again. `application/ensureVerified.ts:174-180`, `ensureVerified.test.ts:164-221`
- **IDV-22**: A `/start-session` answer with `required: true` but no verification id or session token counts as unavailable. `infrastructure/http/verificationApi.ts:115-117`
- **IDV-23**: The consent screen shows the document step only when the requirement is not a reauth and the checks are not `liveness_only`. It shows the selfie step when it is a reauth or the checks are not `identity_only`. Missing checks default to `identity_and_liveness`. `presentation/GateScreen.tsx:78-81`

### Capture and result
- **IDV-24**: The gate modal is hidden, and the gate waits for it to settle, before the provider capture opens. `application/ensureVerified.ts:182`, `presentation/IdentityGateProvider.tsx:92-95`
- **IDV-25**: After a completed capture, the result is polled while the outcome is `pending`, with these delays in ms: `[1000,1500,2000,3000,4000,5000,5000,8000,10000,10000,10000]`. After a closed or failed capture it is asked once. `application/ensureVerified.ts:230-242`, `domain/rules.ts:52`, `ensureVerified.test.ts:238-244,284-292`
- **IDV-26**: Outcome `proceed` shows "verified" for 1.2 s, then returns `verified`. `application/ensureVerified.ts:192-194`, `presentation/IdentityGateProvider.tsx:36,97-101`
- **IDV-27**: Outcome `allow_as_presale` shows "in review (allow)" and returns `allow_as_presale`. `application/ensureVerified.ts:195-197`, `ensureVerified.test.ts:278-282`
- **IDV-28**: Outcome `blocked` with status `in_review` shows "in review (block)" with no retry, and returns `blocked`. `application/ensureVerified.ts:199-202`, `ensureVerified.test.ts:271-276`
- **IDV-29**: Outcome `blocked` (declined) shows the decline reason. Retry starts a new session, and close returns `blocked`. Unknown reasons show a generic text. `application/ensureVerified.ts:203-204`, `presentation/GateScreen.tsx:24-30,172-183`, `ensureVerified.test.ts:253-269`
- **IDV-30**: Outcome still `pending` after a completed capture and all polls shows "in review" with the `on_review` fallback, and returns that fallback's status. `application/ensureVerified.ts:205-210`, `ensureVerified.test.ts:246-251`
- **IDV-31**: A closed capture, or outcome `retry`, shows "incomplete". Retry starts a new session, and close returns `cancelled`. When the closed capture was already decided server-side, that decision is used instead. `application/ensureVerified.ts:211-221`, `ensureVerified.test.ts:284-297`
- **IDV-32**: A capture that failed with `camera_denied` shows the camera screen (retry, open OS settings, give up). Give up returns `cancelled`. `application/ensureVerified.ts:216-221`, `presentation/GateScreen.tsx:207-218`, `ensureVerified.test.ts:299-306`
- **IDV-33**: A capture that failed with a network error counts as unavailable (fallback screen). `application/ensureVerified.ts:184-186`, `ensureVerified.test.ts:354-358`

### Unavailable fallback
- **IDV-34**: On the unavailable screen, Retry re-runs the attempt from `checking`. `application/ensureVerified.ts:119`, `ensureVerified.test.ts:331-336`
- **IDV-35**: On the unavailable screen, Continue returns `allow_as_presale` when `when_unavailable = allow_as_presale`, otherwise `blocked`. Cancel returns `cancelled`. `application/ensureVerified.ts:113-121`, `ensureVerified.test.ts:317-329`
- **IDV-36**: The unavailable screen offers Continue only at `customer_created`, or when the fallback is `allow_as_presale`. Otherwise it offers only Retry and Cancel. `presentation/GateScreen.tsx:260-270`
- **IDV-37**: For an error of kind "other", the unavailable screen shows the server message. Other kinds show a generic text. `application/ensureVerified.ts:112-118`, `ensureVerified.test.ts:360-365`
- **IDV-38**: Error kinds `disabled` or `not_supported` during a run return `not_required` and refresh the policy in the background. `application/ensureVerified.ts:108-111`, `ensureVerified.test.ts:367-375`

### Verify-first (new customer)
- **IDV-39**: When the policy does not verify at creation, verify returns `not_required` with no lookup. `application/verifyNewCustomer.ts:29-30`, `verifyNewCustomer.test.ts:145-156`
- **IDV-40**: The document is normalized and searched among local customers (any row with a document and no `deleted_at`, compared normalized, newest first). A match returns `existing` with that id, with no UI or network. `application/verifyNewCustomer.ts:32-34`, `infrastructure/local/powersyncLocalCustomers.ts:16-24`, `verifyNewCustomer.test.ts:159-165`
- **IDV-41**: When the server lookup says `match = this_unit`, the result is `existing` with the server's customer id, and no session is started. `application/verifyNewCustomer.ts:49,69`, `verifyNewCustomer.test.ts:167-176`
- **IDV-42**: When the lookup says requirement `none` and returns an identity (or the customer status is `verified`), the result is `verified` with the reserved id and that identity. `inherited` is true only when the reason is `verified_in_other_unit`. `application/verifyNewCustomer.ts:70-76`, `verifyNewCustomer.test.ts:195-221`
- **IDV-43**: When the lookup says requirement `none` and there is neither an identity nor verified status, the result is `unverified` with the reserved id and `asPresale: false`. `application/verifyNewCustomer.ts:79`, `verifyNewCustomer.test.ts:261-264`
- **IDV-44**: When the lookup requires a verification, the session uses the reserved id and trigger `customer_created`. The screens use the `new_customer` moment. An approved result returns `verified` with the identity read, which is null for a liveness-only check. `application/verifyNewCustomer.ts:50-56,80-86`, `verifyNewCustomer.test.ts:179-193,223-226`
- **IDV-45**: In verify-first, an `allow_as_presale` gate status returns `unverified` with `asPresale: true` and the reserved id. The id is null when the lookup never answered (for example offline). `application/verifyNewCustomer.ts:87-88`, `verifyNewCustomer.test.ts:253-259,275-279`
- **IDV-46**: In verify-first, a declined result that is closed returns `blocked`. Consent refused returns `cancelled`. Offline with fallback `block` gives only retry or cancel, and cancel returns `cancelled`. `application/verifyNewCustomer.ts:89-92`, `verifyNewCustomer.test.ts:228-251,268-273`
- **IDV-47**: A missing lookup endpoint (`not_supported`) returns `not_required`, and the modal closes. `application/verifyNewCustomer.ts:45-47,68`, `verifyNewCustomer.test.ts:281-285`
- **IDV-48**: The lookup sends the document as typed (trimmed by the screen), not normalized. `application/verifyNewCustomer.ts:43`, `verifyNewCustomer.test.ts:187`

### HTTP error classification
- **IDV-49**: No HTTP response (offline, timeout, DNS) is classified as `unavailable`. `infrastructure/http/verificationApi.ts:160-163`, `verificationApi.test.ts:16-17`
- **IDV-50**: The codes `identity.provider_unavailable` and `identity.not_configured`, and statuses ≥500, 408 and 429, are classified as `unavailable`. `infrastructure/http/verificationApi.ts:170-172,175`, `verificationApi.test.ts:18-20`
- **IDV-51**: The code `identity.customer_not_found` is classified as `customer_not_found`, which the gate treats as unavailable. The code `identity.disabled` is classified as `disabled`. `infrastructure/http/verificationApi.ts:168-169`, `verificationApi.test.ts:21-22`
- **IDV-52**: A 404 whose code does not start with `identity.` is classified as `not_supported` (older API). `infrastructure/http/verificationApi.ts:174`, `verificationApi.test.ts:23`
- **IDV-53**: Any other error is classified as `other`, and the message comes from `msg`, otherwise `message`. `infrastructure/http/verificationApi.ts:166,176`, `verificationApi.test.ts:24,29-31`
- **IDV-54**: An identity from the API maps `first_name`, `last_name` and `document_number` (null becomes ""), `document_type_id` (number becomes a string, null stays null) and `birth_date` (empty becomes null). `infrastructure/http/verificationApi.ts:66-75`

### Policy cache
- **IDV-55**: The policy is cached in memory and in AsyncStorage, tagged with a djb2 base-36 fingerprint of the device token. When the token's fingerprint differs, the cache reads as null. `infrastructure/cache/asyncStoragePolicyStore.ts:20-41`
- **IDV-56**: Storage errors on read return null. Storage errors on save keep the in-memory copy. `infrastructure/cache/asyncStoragePolicyStore.ts:38-40,47-49`
- **IDV-57**: A refresh runs when the provider mounts and when the app becomes active, at most once every 10 minutes. `presentation/IdentityGateProvider.tsx:38,60-69`
- **IDV-58**: A refresh that fails with `not_supported` or `disabled` saves a null policy. `unavailable` keeps the last policy without a log. Other errors keep it and log a warning. `application/ensureVerified.ts:59-68`, `ensureVerified.test.ts:377-397`

### Provider (Didit)
- **IDV-59**: The SDK is loaded lazily on the first capture. It is started with the language code (the app language before "-", default "es"), the language selector hidden, close-on-complete, the close button shown and an exit confirmation. `infrastructure/provider/diditProvider.ts:12-14,35-42`
- **IDV-60**: The SDK results map as follows: `completed` and `cancelled` pass through, and errors map `sessionExpired` to session_expired, `networkError` to network, `cameraAccessDenied` to camera_denied, anything else to unknown. A failure to load or start the SDK gives a failed/unknown result. `infrastructure/provider/diditProvider.ts:16-27,43-53`

### Android back on the modal
- **IDV-61**: Android back means:
  - consent: refuse;
  - declined, in_review, camera or incomplete result: close;
  - unavailable at `customer_created`: continue;
  - unavailable elsewhere: cancel;
  - progress and the verified screen: nothing.

  `presentation/GateScreen.tsx:36-41`

### Consumers
- **IDV-62**: The credit (create sale) flow runs the gate with trigger `credit`. When the result is `allow_as_presale` it submits a presale instead of a sale. It aborts when it cannot continue. `src/app/(main)/(sales)/create_sale.tsx:253-266`
- **IDV-63**: The new-customer flow, in standard mode, runs the gate with `customer_created` after the customer is saved, and ignores the result. `src/app/(main)/(sales)/new_client.tsx:166`

## 6. Data

**API endpoints** (base `/identity-verification/mobile`, on the app's axios instance with the device token and Accept-Language headers):
- `GET /policy` returns `{enabled, checks: identity_and_liveness|identity_only|liveness_only, on_customer_creation, on_credit_if_unverified, reauth_mode: off|every_credit|renewals_only|interval, reauth_interval_days, identity_validity_days, reuse_window_minutes, on_review: block|allow_as_presale, when_unavailable: block|allow_as_presale, configured}`
- `POST /requirement` with `{customer_id, trigger: customer_created|credit}` returns `{requirement: {kind: none|full|reauth, checks?, reason}, customer_status: unverified|pending|verified|rejected|expired, on_review, when_unavailable}`
- `POST /start-session` with `{customer_id, trigger, consent: {accepted, given_at (ISO), text_version}, language}` returns `{required, requirement, verification_id?, session_token?}`
- `POST /refresh-session` with `{verification_id}` returns `{verification_id, status: created|in_progress|approved|declined|in_review|abandoned|expired|error, outcome: proceed|blocked|allow_as_presale|pending|retry, decline_reason, customer_status, identity?: {first_name, last_name, document_number, document_type_id (number|null), birth_date (YYYY-MM-DD|null)}}`
- `POST /lookup` with `{document_number}` returns `{match: none|this_unit|other_unit, customer_id (existing or reserved), requirement, customer_status, identity?, on_review, when_unavailable}`

**Local tables**: `customers` is read for the verify-first local match (id, document_number, deleted_at, created_at). PowerSync's CRUD upload queue is read to detect pending changes.

**AsyncStorage keys**: `@identity_verification_policy` (read/write, `{device: fingerprint, policy}`), `@auth_token` (read only, for the fingerprint).

**Query keys**: none (no React Query).

## 7. Offline / connectivity behavior

- The decision that nothing is required is made offline from the cached policy, so a disabled feature never touches the network.
- Before the first successful policy fetch (fresh pairing, or a token change), the policy is null, so the gate is skipped and verify-first is off.
- Any step that needs the server (requirement, lookup, session) fails as unavailable when offline. The advisor then chooses Retry, Continue (presale or unverified, as the policy allows) or Cancel.
- The server must know the customer before the requirement is checked, so the gate waits up to 30 s for the local upload queue to drain.
- The verify-first local match works offline (synced customers plus unsynced local ones).

## 8. Native / Expo touchpoints

- `@didit-protocol/sdk-react-native` 4.15.2 is the native capture of the document and selfie, loaded lazily. The config plugin disables NFC on Android and iOS.
- The CAMERA permission is used by the SDK. Denied permission has its own screen with `Linking.openSettings()`.
- `expo-network` provides the connectivity check.
- AsyncStorage holds the policy cache.
- `AppState` triggers the foreground policy refresh.
- An RN `Modal` (statusBarTranslucent) holds the gate. Native modals need settle delays of 450 ms on iOS and 80 ms on Android.

## 9. Open questions

1. In verify-first, `asPresale: true` (created unverified) is returned but the new-customer screen drops it. Should the customer's first credit be forced to a presale without re-asking?
2. The local "existing" match is organization-wide (all synced customers, including other units and inactive ones), but the copy says "registered in your unit". Should it filter by unit and active status?
3. Should the post-create (`customer_created`) gate's `blocked` or `cancelled` result do anything (for example a flag on the customer, or a warning)? Today it is ignored.
4. A `customer_not_found` error (customer not uploaded yet) shows the generic unavailable screen. Should it get its own message or an automatic retry after sync?
5. In verify-first, should the document number and type stay editable in personal info after a lookup or verification of a different document?
6. Should a first launch with no cached policy block verify-first until the policy loads?
7. Is `reauth_interval_days`, `reuse_window_minutes` or `identity_validity_days` used client-side beyond `mayRequire`? Today they are server-only.
