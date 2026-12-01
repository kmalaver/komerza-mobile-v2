# Profile & Settings (More tab)

## 1. Purpose
The "More" tab: shows the advisor's identity, links to profile, cash close, applications, expense requests and configuration; configuration hosts language selection and an About page. Profile data is read from the locally synced advisor record.

## 2. Legacy files
- src/app/(main)/(tabs)/more.tsx
- src/constants/settings.tsx (More menu items)
- src/app/(main)/(more)/_layout.tsx
- src/app/(main)/(more)/profile.tsx
- src/app/(main)/(more)/edit_profile.tsx (unreachable: entry button commented out)
- src/app/(main)/(more)/configuration.tsx
- src/constants/configuration.tsx (configuration menu items)
- src/app/(main)/(more)/language.tsx
- src/app/(main)/(more)/about.tsx
- src/app/(main)/(more)/help.tsx (orphan: no navigation leads here)
- src/components/Profile/index.tsx, src/components/Profile/styled.ts
- src/components/LanguagePicker/index.tsx
- src/components/Header/index.tsx (version on More tab, avatar elsewhere)
- src/hooks/useAdvisor.ts
- src/hooks/useUnits.ts
- src/hooks/useCustomers.ts (`useListDocumentTypes`, used by edit profile)
- src/lib/queries/advisor.ts
- src/lib/queries/units.ts
- src/i18n/index.ts, src/i18n/languages.ts, src/i18n/useLanguage.ts, src/i18n/labels.ts (`documentTypeLabel`)
- src/constants/config.ts:3 (APP_VERSION)
- src/contexts/PairingContext.tsx (resetPairing; logout item commented out)
- src/locales/*/settings.json, nav.json, common.json

## 3. Screens

**More tab** — route `/(main)/(tabs)/more`
- Header: logo + app version text (instead of bell/avatar).
- Card: avatar initials + "first_name first_last_name"; "My profile" link → profile.
- Menu: Close cash (→ `/(main)/(more)/close_cash` with `returnTo=/(main)/(tabs)/more`), Loan applications (→ `/(main)/(more)/pre_sales`), Expense requests (→ `/(main)/(more)/pre_discharges`), Configuration (→ `/(main)/(more)/configuration`). Separators between items.
- Loading: renders nothing until the advisor query resolves. Empty (no advisor): name renders blank/"undefined".
- Logout item exists commented out (not available).

**Profile** — route `/(main)/(more)/profile`
- Header title shows the More-tab label (not "Profile"); back button.
- Section title "Profile", rows: Name (first + second name, wrapped at 15 chars), Last names (first + second last name, wrapped 15), Document number, Mobile (prefixed literal "(54) "), Email. Missing values show "-" (except name/last names, see PROF-10).
- Bottom action: "Change PIN" → `/(main)/(more)/change_pin` (owned by another feature). "Edit" button commented out.
- Loading: full-screen spinner. Error: none.

**Edit profile** — route `/(main)/(more)/edit_profile` (no entry point in UI)
- Fields: document type (bottom-sheet select from synced document types), document number*, first name*, second name, first last name*, second last name, email, phone.
- Submit disabled until valid; shows loading while saving; Cancel → back.
- On success replaces route with profile; on failure shows error toast.
- Loading: loader while advisor or document types load.

**Configuration** — route `/(main)/(more)/configuration`
- Items: Language (hint = current language native name) → language; About → about.

**Language** — route `/(main)/(more)/language`
- Radio list: "Phone language" (hint: which supported language the phone resolves to) + Español 🇨🇴, English 🇺🇸, Português (Brasil) 🇧🇷. Selected item bold + check. Selecting applies immediately.
- Same picker is reused in a modal on the pairing screen (`LanguageButton`, closes on selection).

**About** — route `/(main)/(more)/about`
- Header title shows "Configuration".
- Application: current version, latest version (same value as current), min Android "7.0", max Android "12" (static).
- Support: WhatsApp, mobile, email — static placeholder values.

**Help** — route `/(main)/(more)/help` (unreachable)
- Single collapsible FAQ entry (title + description from translations); tap toggles.

## 4. Flows

**F1 — View profile**: More tab → tap "My profile" → profile screen → back.

**F2 — Change language**
1. More tab → Configuration → Language.
2. Tap an option → preference saved (`@app_language` = code, or removed for "system") → app language switches immediately (all screens re-render; OneSignal language updated).
3. Back → configuration shows the new language name as hint.

**F3 — Edit profile (dormant)**
1. Navigate to edit_profile (no UI entry).
2. Form prefilled from local advisor record; select document type via bottom sheet.
3. Submit → local advisor row updated (or created if none) → advisor query invalidated → replace to profile.

**F4 — Startup language**
1. Before first render, saved preference is loaded; "system" (or none) → first supported phone locale, else Spanish.

## 5. Spec items

### More tab
- PROF-01: More tab renders nothing while the advisor is loading. `src/app/(main)/(tabs)/more.tsx:30-32`
- PROF-02: Card shows avatar initials and "first_name first_last_name" of the advisor. `src/app/(main)/(tabs)/more.tsx:43-44`
- PROF-03: "My profile" navigates to `/(main)/(more)/profile`. `src/app/(main)/(tabs)/more.tsx:46`
- PROF-04: Menu lists exactly, in order: Close cash, Loan applications, Expense requests, Configuration. `src/constants/settings.tsx:23-49`
- PROF-05: Close cash item navigates with param `returnTo=/(main)/(tabs)/more`. `src/constants/settings.tsx:27`
- PROF-06: The More tab header shows "version X" instead of the bell and avatar. `src/components/Header/index.tsx:39-46`
- PROF-07: APP_VERSION = `EXPO_PUBLIC_VERSION` → Expo config version → `"1.0.0"`. `src/constants/config.ts:3`

### Avatar
- PROF-08: Avatar shows first letter of first_name (fallback "K") and first letter of first_last_name (fallback "M"), separated by a space; renders nothing while loading. `src/components/Profile/index.tsx:13-19`

### Profile
- PROF-09: Profile shows a full-screen spinner while loading. `src/app/(main)/(more)/profile.tsx:57`
- PROF-10: Name row = "first_name second_name" and Last-names row = "first_last_name second_last_name", wrapped at 15 characters; the "-" fallback never triggers (null parts render literally). `src/app/(main)/(more)/profile.tsx:76-78`
- PROF-11: Document, email show "-" when empty. `src/app/(main)/(more)/profile.tsx:80,84`
- PROF-12: Mobile row is always prefixed with "(54) " (even when value is "-"). `src/app/(main)/(more)/profile.tsx:82`
- PROF-13: A row hides its value element when the value is falsy. `src/app/(main)/(more)/profile.tsx:39`
- PROF-14: "Change PIN" navigates to `/(main)/(more)/change_pin`. `src/app/(main)/(more)/profile.tsx:94-98`
- PROF-15: Profile is read-only (edit entry disabled). `src/app/(main)/(more)/profile.tsx:89-93`

### Advisor data
- PROF-16: The advisor is the first row of the local `sales_advisors` table (no filter); none → null. `src/lib/queries/advisor.ts:7-10`
- PROF-17: Advisor query key `["advisor"]`; it is not live — it updates only on refetch/invalidation. `src/hooks/useAdvisor.ts:7-12`

### Edit profile (dormant)
- PROF-18: document_number required, min length 6. `src/app/(main)/(more)/edit_profile.tsx:41`
- PROF-19: document_type_id required. `src/app/(main)/(more)/edit_profile.tsx:42`
- PROF-20: first_name and first_last_name required; second names, phone optional (no format check on phone). `src/app/(main)/(more)/edit_profile.tsx:44-48`
- PROF-21: email optional but must be a valid email when non-empty. `src/app/(main)/(more)/edit_profile.tsx:43`
- PROF-22: Validation runs on every change; submit disabled while invalid. `src/app/(main)/(more)/edit_profile.tsx:92,232`
- PROF-23: Form is prefilled from the advisor record with empty strings for null fields. `src/app/(main)/(more)/edit_profile.tsx:96-108`
- PROF-24: Document type options come from synced document types, labeled via translated code/name. `src/app/(main)/(more)/edit_profile.tsx:73-77`
- PROF-25: Save updates the existing advisor row (all fields + updated_at); if none exists a new advisor row is inserted with uuidv7. `src/lib/queries/advisor.ts:13-49`
- PROF-26: Successful save invalidates `["advisor"]` and replaces the route with profile. `src/hooks/useAdvisor.ts:18-20`; `edit_profile.tsx:146-147`
- PROF-27: Failed save shows a generic error toast and stays on the form. `src/app/(main)/(more)/edit_profile.tsx:148-152`

### Configuration & language
- PROF-28: Configuration lists Language (with current language native name as hint) and About. `src/constants/configuration.tsx:20-32`
- PROF-29: Language options are "system", es, en, pt-BR in that order. `src/components/LanguagePicker/index.tsx:17`
- PROF-30: The selected option equals the saved preference ("system" when none saved). `src/i18n/useLanguage.ts:9-13`; `src/i18n/index.ts:73-79`
- PROF-31: "System" hint shows the native name of the language the phone resolves to. `src/components/LanguagePicker/index.tsx:48-52`
- PROF-32: Choosing "system" removes `@app_language`; choosing a language stores its code; the app switches language immediately. `src/i18n/index.ts:89-93`
- PROF-33: Phone locale resolution: first locale whose tag starts with es → es, en → en, pt → pt-BR; none → es. `src/i18n/index.ts:19-29`; `languages.ts:27-34`
- PROF-34: A saved but unrecognized preference is treated as "system". `src/i18n/index.ts:75`
- PROF-35: The saved preference is applied before any screen renders. `src/i18n/index.ts:82-86`; `src/app/_layout.tsx:16-17,93`
- PROF-36: Language preference is device-wide: not synced and not cleared on unpair. `src/i18n/languages.ts:6-7`
- PROF-37: Pairing-screen language button opens the picker in a modal and closes it after a selection. `src/components/LanguagePicker/index.tsx:67-97`

### About / Help
- PROF-38: About shows current version and "latest version" both equal to APP_VERSION. `src/app/(main)/(more)/about.tsx:54-56`
- PROF-39: About shows static min Android "7.0", max Android "12" and static support contacts. `src/app/(main)/(more)/about.tsx:58-68`
- PROF-40: Help FAQ entry toggles its description on tap (single shared toggle). `src/app/(main)/(more)/help.tsx:30,53-61`

### Unit (shared)
- PROF-41: Unit read = first `units` row; missing → error "unit not found"; sets money country from `country_id`. `src/lib/queries/units.ts:6-13`
- PROF-42: Unit `payment_frequencies_config` invalid JSON → undefined; `work_days` parsed as JSON (empty → {}); `decimal_precision` forced to 0; timezone default `America/Bogota`. `src/lib/queries/units.ts:15-30`
- PROF-43: Unit query key `["unit"]`. `src/hooks/useUnits.ts:5-11`

## 6. Data
- Local tables read: `sales_advisors` (id, first_name, second_name, first_last_name, second_last_name, document_number, document_type_id, phone_number, email, created_at, updated_at), `document_types`, `units`, `devices` (getDevice).
- Local tables written: `sales_advisors` (edit profile only — uploaded through PowerSync CRUD).
- API: none directly.
- Query keys: `["advisor"]`, `["unit"]`, document types key from useCustomers.
- AsyncStorage: `@app_language`.

## 7. Offline / connectivity behavior
- Entirely local: profile, language and about work offline. Edit-profile writes go to the local DB and upload when online.

## 8. Native / Expo touchpoints
- expo-localization (phone locales), expo-constants (version), @gorhom/bottom-sheet (edit profile select), RN Modal (language button).

## 9. Open questions
- Is edit profile intentionally disabled? Should the advisor be editable from the device at all (insert path would create a new advisor row)?
- Phone prefix "(54)" is Argentina's code while the default country is Colombia; should it come from the unit country?
- About: real support contacts / latest-version source? Max Android 12 is outdated.
- Help screen is unreachable — drop or link from Configuration?
- Logout is commented out — is there any user-facing unpair?
- Should the profile/More data be live (watch query) after a sync changes the advisor?
- Close cash, applications, expense requests and change PIN are linked from here but specified in their own feature docs.
