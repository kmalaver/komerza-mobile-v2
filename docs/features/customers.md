# Customers

## 1. Purpose

Register new customers (2-step wizard, or 3 steps when the organization verifies identity first), pick an existing customer to start a loan, view a customer's details / references / loan history, edit the customer, and add, edit or delete their references. All reads and writes go to the local offline database. There is no server call, except the identity verification described in `identity-verification.md`.

## 2. Legacy files

- `src/app/(main)/(sales)/new_client.tsx`: new customer wizard (steps 0/1/2)
- `src/app/(main)/(sales)/registered_client.tsx`: pick an existing customer (search)
- `src/app/(main)/(sales)/customer_details.tsx`: customer details with tabs
- `src/app/(main)/(sales)/edit_customer.tsx`: edit customer
- `src/app/(main)/(sales)/create_reference.tsx`: add reference
- `src/app/(main)/(sales)/edit_reference.tsx`: edit reference
- `src/app/(main)/(sales)/_layout.tsx`: stack, no header
- `src/screens/new_client/DocumentStep.tsx`, `PersonalInfoStep.tsx`, `ReferenceStep.tsx`, `VerifiedIdentityCard.tsx`, `verifiedIdentity.ts`, `verifiedIdentity.test.ts`
- `src/screens/registered_client/CustomerCard/index.tsx` (+ `styled.ts`)
- `src/screens/registered_client/ReferenceCard/index.tsx` (+ `styled.ts`)
- `src/contexts/NewClientContext.tsx`: **dead code**, nothing mounts it
- `src/hooks/useCustomers.ts`, `src/hooks/useSales.ts` (`useHasActiveSale`), `src/hooks/useUnits.ts`, `src/hooks/useRefreshOnFocus.ts`
- `src/lib/queries/customers.ts`, `src/lib/queries/sales.ts` (`hasActiveSale`, `withSalesSemaphore`), `src/lib/queries/units.ts` (`getUnit`), `src/lib/queries/cash.ts` (`getCurrentCashOffline`)
- `src/lib/powersync/schema.ts` (tables `customers`, `customer_references`, `customer_files`, `document_types`)
- `src/utils/schema.ts` (`personalInfoSchema`, `referenceSchema`), `src/utils/calendarDate.ts`, `src/utils/functions.ts` (`formatCustomerName`, `capitalize`, `sqliteDate`)
- `src/i18n/labels.ts` (`documentTypeLabel`)
- `src/components/CardUser/index.tsx`, `src/components/TextField/index.tsx` (TextField, InputSearch, InputSelect, InputTextArea), `src/components/BottomSheet`, `src/components/DatePicker`, `src/components/ProgressIndicator`, `src/components/Modal`, `src/components/Toast`
- `src/screens/sales/CardSale` (loan history rows; belongs to the sales feature)
- Entry points: `src/app/(main)/(tabs)/home.tsx:74-80`, `src/app/(main)/(tabs)/sales.tsx:162-168`
- `src/locales/<lng>/customers.json`, `validation.json`, `errors.json`

ImageUploader and AttachmentManager are **not** used by any customer screen. The `customer_files` rows are loaded with the customer (`lib/queries/customers.ts:118-120`) but no screen shows them. Customers have no photos or attachments in the legacy UI.

## 3. Screens

### 3.1 New customer: `/(main)/(sales)/new_client` (no params)
- Header: back arrow and title. The title is "New customer" on steps 0 and 1 and "Add reference" on step 2.
- While the cached identity policy is being read, the screen shows a full-screen loader (`new_client.tsx:170`).
- **Step 0, Document** (only when the organization verifies new customers first). Shows a title, a hint, and one document number field. The bottom has a progress indicator (1/3) and the buttons "Continue" (loading and disabled while busy) and "Cancel".
  - When a matching customer is found, the field is disabled and a card says "Already a customer". It adds an extra line when the customer has an active loan. The buttons become "Go to loan" (no active loan) or "View customer" (active loan), plus "Use another document".
- **Step 1, Personal info**. A loader shows while document types load. When a verified identity exists, a read-only card at the top shows name, document type and number, and birth date, plus the caption "some fields were not read" when fewer than 5 fields came from the document. Fields: document type (bottom-sheet select), document number*, first name*, last name*, alias*, birth date (date picker), email, phone*, neighborhood, address*, comments (textarea). Fields given by the verified document are hidden. Bottom: progress (1/2 or 2/3), "Next", "Cancel".
- **Step 2, Reference**. Fields: full name*, phone* (placeholder "+57"), email, address, comments. Bottom: progress (2/2 or 3/3), "Create customer" (disabled until the form is valid and while saving) and "Continue without reference". Errors show as a toast.

### 3.2 Registered customer: `/(main)/(sales)/registered_client` (no params)
- Header, search input, the title "Select a customer", a separator, and a scroll list of customer cards.
- Card: avatar, `(alias) First Last`, "ID {consecutive}". Tapping the name area starts a loan. "View info" opens the details.
- Loading: a full-screen spinner whenever the current query is loading, including every new search term (see issues). Empty list: nothing is rendered (no empty state). Errors: not handled.

### 3.3 Customer details: `/(main)/(sales)/customer_details?customerId=`
- Header "Customer information". The customer card (CardUser) shows the customer ID (consecutive, or the first 8 characters of the id), the created date and time, the name, the document, an "Edit" button and a share icon that does nothing.
- Three tabs (local state, default Details):
  - **Details**: name, alias, client ID (consecutive), document, mobile, address. Each shows "-" when empty. Pull to refresh.
  - **References**: list in reverse of the stored order. Empty state: "No references". Each card shows the name and "ID" plus the first 8 characters of the reference id in upper case, with delete (confirmation modal) and edit buttons.
  - **History**: the customer's loans, newest first, as sale cards. Empty state: "No loan history".
- Bottom: the tab's action button ("Edit" on Details, disabled without permission; "Add reference" on References; none on History). A "Renew" button appears when the customer has no active loan.
- Loading: a spinner while the customer or the unit loads. Not found: no error UI, all values show "-".

### 3.4 Edit customer: `/(main)/(sales)/edit_customer?customerId=`
- Same fields as step 1. Fields locked by verification are hidden and shown in the read-only verified card with the caption "These were verified with the document and cannot be edited".
- "Save changes" is disabled while the form is invalid and shows a loader while saving. "Cancel" goes back.
- Loading: a loader while the customer or document types load. Errors show as a toast.
- Without permission: a toast, then after 1.5 s the screen replaces itself with the details.

### 3.5 Add reference: `/(main)/(sales)/create_reference?customerId=`
### 3.6 Edit reference: `/(main)/(sales)/edit_reference?customerId=&referenceId=`
- Both show the same reference form as step 2, with "Save reference" (disabled while invalid, loading while pending) and "Cancel". Errors show as a toast. A spinner shows while loading.

## 4. Flows

### 4.1 New customer, standard (no verify-first)
1. Home or Sales tab, "New customer", then push `new_client`.
2. Step 1: the advisor fills personal info and taps Next. The form validates (CUST-10..CUST-22) and its data is kept in memory.
3. Step 2: the advisor fills a reference and taps "Create customer", or taps "Continue without reference".
4. The customer (plus 0 or 1 reference) is written locally (CUST-30..CUST-37).
5. The identity gate runs with trigger `customer_created`. It may show screens; its result is ignored.
6. `replace` to `create_sale?customerId=<new id>`.

### 4.2 New customer, verify-first
1. Push `new_client`. The cached policy says verify-first, so step 0 shows.
2. The advisor types a document and taps Continue. Identity verification runs (see `identity-verification.md`), with the button showing busy meanwhile.
3. The result decides what happens next:
   - `existing`: the existing-customer card shows. The app checks whether that customer has an active loan. "Go to loan" does `replace` to `create_sale?customerId`, "View customer" does `replace` to `customer_details?customerId`, and "Use another document" clears the card.
   - `verified`: keep the reserved id, the identity and the document, then go to step 1 with the identity fields hidden.
   - `unverified`: keep the reserved id (or none) and go to step 1 with nothing hidden.
   - `not_required`: go to step 1 using today's flow (local id; gate after save).
   - `blocked` / `cancelled`: stay on step 0.
4. Step 1: the document number field is pre-filled with the typed document.
5. Step 2, then save with the reserved id when there is one. The verified identity values override the form values. The gate is **not** re-run.
6. `replace` to `create_sale?customerId`.

### 4.3 Back navigation in the wizard
1. Header back on the first step leaves the screen. On a later step it goes to the previous step.
2. A native back (swipe or hardware) on a later step is intercepted and goes back one step.
3. Going from step 1 back to step 0 (verify-first) discards the prepared identity and the personal data.
4. "Cancel" on step 1 calls navigation back. When step 1 is not the first step, the interception turns that into "previous step" (CUST-06).
5. Leaving to create_sale or details turns the interception off.

### 4.4 Start a loan for an existing customer
1. Push `registered_client`. The list shows active customers of this unit with no unfinished sale.
2. The advisor types a search. It is applied after 150 ms (input) plus 800 ms (screen) debounce.
3. Tap the name area. If the customer has an active sale (or any sale in the current cash), a toast says a loan already exists. Otherwise push `create_sale?customerId`.
4. "View info" pushes `customer_details?customerId`.

### 4.5 Edit customer
1. From details (Edit button or the card's Edit), push `edit_customer?customerId`, if the unit allows editing.
2. The form is pre-filled. The advisor saves, the customer is updated locally, then `replace` to `customer_details?customerId`.

### 4.6 References
1. Details, References tab, "Add reference": push `create_reference?customerId`. Save, then `replace` to `customer_details?customerId`.
2. Card edit: push `edit_reference?customerId=<reference.customer_id>&referenceId`. Save, then `replace` to details.
3. Card trash: a confirmation modal opens. "Delete" hard-deletes the row and closes the modal. "Close" only closes it.

## 5. Spec items

### Wizard structure
- **CUST-01**: When the cached policy says verify-first, the wizard has 3 steps (document, personal info, reference). Otherwise it has 2 (personal info, reference). `new_client.tsx:60,171-172`
- **CUST-02**: Until the "verify-first?" answer is known, the screen shows only a loader. `new_client.tsx:170`
- **CUST-03**: The title is "Add reference" on the reference step and "New customer" on the other steps. `new_client.tsx:181`
- **CUST-04**: The progress indicator shows step N of the total: document 1, personal info 1+offset, reference 2+offset, where offset is 1 in verify-first. `new_client.tsx:173,203,210`, `DocumentStep.tsx:103`
- **CUST-05**: Back (header or native gesture) on a step after the first goes to the previous step instead of leaving. On the first step it leaves the screen. `new_client.tsx:83-99`
- **CUST-06**: "Cancel" on the personal-info step goes to the previous step when that step is not the first. It leaves the screen when it is the first. `new_client.tsx:202,85-88`
- **CUST-07**: Going back from personal info to the document step (verify-first) discards the prepared customer id, the identity and the personal data. `new_client.tsx:74-78`
- **CUST-08**: Going back from reference to personal info keeps the entered personal data as default values. `new_client.tsx:199`
- **CUST-09**: After a successful creation the wizard replaces itself with `create_sale?customerId=<id>`, so back does not return to the wizard. `new_client.tsx:101-104,167`

### Document step (verify-first)
- **CUST-50**: The document field is required, at least 6 and at most 50 characters (validated before trimming). It is validated on submit only. `DocumentStep.tsx:19,60`, `utils/schema.ts:33-37`
- **CUST-51**: The document is sent trimmed to verification. `DocumentStep.tsx:129`
- **CUST-52**: While verifying, Continue shows busy and is disabled, and the field is disabled. `DocumentStep.tsx:85,127-128`
- **CUST-53**: Result `existing`: show the "Already a customer" card, disable the field, and look up whether that customer has an active loan. `new_client.tsx:112-114`, `DocumentStep.tsx:85-99`
- **CUST-54**: An existing customer without an active loan gets "Go to loan", which replaces with `create_sale?customerId`. With an active loan it gets "View customer", which replaces with `customer_details?customerId` plus a caption. `DocumentStep.tsx:93-119`
- **CUST-55**: "Use another document" clears the existing card and re-enables the field. `new_client.tsx:194`, `DocumentStep.tsx:120`
- **CUST-56**: Result `verified` or `unverified`: keep the reserved id (may be null), the identity (null for unverified) and the typed document, then go to personal info. `new_client.tsx:115-122`
- **CUST-57**: Result `not_required`: go to personal info using the standard flow (no reserved id; the gate runs after save). `new_client.tsx:123-126`
- **CUST-58**: Result `blocked` or `cancelled`: stay on the document step, keep the typed document, create nothing. `new_client.tsx:127-129`
- **CUST-59**: The typed document is pre-filled in personal info, also when no customer was prepared. `new_client.tsx:199`

### Personal info validation (create and edit)
- **CUST-10**: Document type is required (the label has no "*"). Options are the document types of the unit's country plus those with no country. Labels are translated by code, falling back to the stored name. `utils/schema.ts:38`, `lib/queries/customers.ts:222-231`, `i18n/labels.ts:35-36`
- **CUST-11**: Document number is required, length 6–50. `utils/schema.ts:33-37`
- **CUST-12**: First name is required, max 50. `utils/schema.ts:43-46`
- **CUST-13**: Last name is required, max 50. `utils/schema.ts:47-50`
- **CUST-14**: Alias is required, max 50. `utils/schema.ts:30`
- **CUST-15**: Address is required, max 50. `utils/schema.ts:29`
- **CUST-16**: Phone is required, max 50, and must match `^[0-9+\-\s()]+$`. There is no minimum length. `utils/schema.ts:14,55-59`
- **CUST-17**: Email is optional. When it is not empty it must match `^[^\s@]+@[^\s@]+\.[^\s@]+$`. `utils/schema.ts:15,39-42`
- **CUST-18**: Neighborhood is optional, max 50. `utils/schema.ts:51-54`
- **CUST-19**: Comments are optional, max 250. `utils/schema.ts:32`
- **CUST-20**: Birth date is optional, with no range check (future dates are accepted). `utils/schema.ts:31`
- **CUST-21**: Validation runs on every change and blur, and errors show under each field. Choosing a document type clears its error. `PersonalInfoStep.tsx:77,113-115`
- **CUST-22**: Fields given by a verified identity (first name, last name, document number, document type, birth date; each only when not empty) are hidden and not validated. Example: an 80-character verified first name passes. `verifiedIdentity.ts:13-33`, `verifiedIdentity.test.ts:25-29`
- **CUST-23**: An identity field the document did not give (null or empty) is still asked and validated. `verifiedIdentity.test.ts:31-35`
- **CUST-24**: The verified card shows the "missing fields" caption when fewer than 5 identity fields were given. `PersonalInfoStep.tsx:134`
- **CUST-25**: A verified birth date "YYYY-MM-DD" is shown as that same local day in any time zone. A non ISO value is ignored. `utils/calendarDate.ts:18-21`, `verifiedIdentity.test.ts:37-41`

### Reference step in the wizard
- **CUST-26**: Reference validation: name required, max 50; phone required, max 50, phone regex; email optional, email regex; address optional, max 50; comments optional, max 250. `utils/schema.ts:65-71`
- **CUST-27**: "Create customer" is disabled until the reference form is valid, and while saving. `ReferenceStep.tsx:96`
- **CUST-28**: "Continue without reference" creates the customer with no references, whatever the reference form contains. It is disabled while saving. `ReferenceStep.tsx:66-72,102-108`
- **CUST-29**: The wizard adds at most 1 reference. Empty optional reference fields are saved as `""`. `ReferenceStep.tsx:52-60`, `new_client.tsx:151-153`
- **CUST-38**: When creation fails, a toast shows the error message (or the generic "Could not create customer") and the wizard stays on the reference step. `ReferenceStep.tsx:61-63,69-71`

### Creating a customer (local write)
- **CUST-30**: The document number is trimmed. Empty after trimming fails with "document required". `lib/queries/customers.ts:151-154`
- **CUST-31**: Duplicate rule: when any customer of the same organization (any unit, active or not) has exactly the same trimmed document, creation fails with "document taken". The comparison is exact, not normalized. `lib/queries/customers.ts:157-165`
- **CUST-32**: The id is the server-reserved id when given (verify-first), otherwise a new UUIDv7. `lib/queries/customers.ts:149`
- **CUST-33**: The new row gets org_id, unit_id and city_id from the current unit, `is_active = 1`, and created_at = updated_at = now (ISO). `lib/queries/customers.ts:179-186`
- **CUST-34**: A birth date is stored as "YYYY-MM-DD" of the local day picked. A string is stored as is. When absent it is stored as null. `lib/queries/customers.ts:169-177`, `utils/calendarDate.ts:7-12`
- **CUST-35**: Empty optional fields (alias, address, comments, email, neighborhood, phone) are stored as `""`, not null. `new_client.tsx:146-160`
- **CUST-36**: When a verified identity exists, first name, last name, document number and document type come from it (when not empty), overriding the form. The birth date comes from it when not null. `new_client.tsx:149-158`
- **CUST-37**: The customer and its references are inserted in one transaction. Each reference gets a new UUIDv7, the customer id, timestamps, and `sync_unit_id` = the current unit. `lib/queries/customers.ts:167-217`
- **CUST-39**: In the standard flow, after saving, the identity gate runs with trigger `customer_created`. Whatever the result, the app continues to create_sale. In verify-first the gate is not re-run. `new_client.tsx:166-167`

### Customer search and selection
- **CUST-40**: The selectable list contains customers with unit_id = the current unit and `is_active = 1`, minus customers that have any sale with no `finished_at` (in any unit). `lib/queries/customers.ts:52-84`
- **CUST-41**: The search is case-insensitive and trimmed. It matches by substring on consecutive, "first last", first name, last name, alias, document number, id or phone. A blank search returns everything. `lib/queries/customers.ts:86-108`
- **CUST-42**: The search applies 800 ms after typing stops (plus a 150 ms input debounce). The clear (x) button applies at once at the input level. `registered_client.tsx:38-42`, `components/TextField/index.tsx:170-187`
- **CUST-43**: The list refetches when the screen regains focus. `registered_client.tsx:32`
- **CUST-44**: The card name shows `(alias) First Last` when there is an alias, otherwise `First Last`, otherwise "-". `utils/functions.ts:223-230`
- **CUST-45**: Tapping the customer name starts a loan (`create_sale?customerId`). When the customer has an active sale, or any sale in the currently open cash, it shows the error toast "already has an active loan" instead. `CustomerCard/index.tsx:40-50`, `lib/queries/sales.ts:450-472`
- **CUST-46**: "View info" opens `customer_details?customerId`. `CustomerCard/index.tsx:36-38`
- **CUST-47**: The list order is the database order. No sorting is applied. `lib/queries/customers.ts:69-83`

### Customer details
- **CUST-60**: Details shows name (first + last), alias, client ID (consecutive), document, mobile and address. Each empty value shows "-". `customer_details.tsx:166-176`
- **CUST-61**: The Edit action requires `unit.can_edit_customer = 1`. Without it the button is disabled. `customer_details.tsx:78-91`
- **CUST-62**: "Renew" (start a loan) shows only when the customer has no active sale (no unfinished sale and no sale in the current cash). It pushes `create_sale?customerId`. `customer_details.tsx:241-246`
- **CUST-63**: The References tab lists the customer's references in reverse of their stored order. When there are none it shows "No references". `customer_details.tsx:182-200`
- **CUST-64**: The History tab lists all the customer's sales (any unit) newest first by created_at, with the payment-status semaphore. When there are none it shows "No loan history". `lib/queries/customers.ts:129-142`, `customer_details.tsx:205-233`
- **CUST-65**: Pull to refresh refetches the customer and shows the refresh indicator for 2 s. `customer_details.tsx:70-76`
- **CUST-66**: An unknown customer id fails the load with "customer not found". The screen shows no error, only "-" values. `lib/queries/customers.ts:126`
- **CUST-67**: The customer card shows the consecutive, or the first 8 characters of the id when there is no consecutive. `components/CardUser/index.tsx:97`
- **CUST-68**: Each reference card shows the name and "ID" plus the first 8 characters of the reference id in upper case. `ReferenceCard/index.tsx:71`

### Edit customer
- **CUST-70**: The form is pre-filled from the customer: empty strings for missing text, and the birth date parsed as a local calendar date. `edit_customer.tsx:160-172`
- **CUST-71**: Without `can_edit_customer = 1`: an error toast shows, then after 1.5 s the screen replaces itself with details. `edit_customer.tsx:151-158`
- **CUST-72**: Fields listed in `identity_locked_fields` (comma-separated) are hidden, not validated, and not written. The verified card shows only the locked values. `edit_customer.tsx:50-52,71-75,132,199-219`
- **CUST-73**: The same validation as creation applies (CUST-10..20), minus the locked fields. `edit_customer.tsx:75`
- **CUST-74**: "Save changes" is disabled while the form is invalid. `edit_customer.tsx:308`
- **CUST-75**: When the document number is sent, it is trimmed. Empty fails with "document empty". Another customer of the organization with the same exact document fails with "document taken by another". The customer itself does not count. `lib/queries/customers.ts:276-290`
- **CUST-76**: The update writes all sent fields and sets updated_at = now. Fields not sent (locked) keep their value. `lib/queries/customers.ts:292-310`
- **CUST-77**: A cleared birth date is not written (the old value stays). `lib/queries/customers.ts:263-272,296`
- **CUST-78**: On success the screen replaces itself with `customer_details?customerId`. On failure a toast shows the message (fallback "Could not update customer"). `edit_customer.tsx:134-140`

### References (customer details)
- **CUST-80**: Add and edit reference use the same validation as CUST-26. Save is disabled while the form is invalid. `create_reference.tsx:52-55,148`, `edit_reference.tsx:53-56,161`
- **CUST-81**: Add reference without `can_edit_customer = 1` silently replaces itself with details (no message). `create_reference.tsx:83-90`
- **CUST-82**: Edit reference without permission shows an error toast and replaces itself with details after 1.5 s. `edit_reference.tsx:93-103`
- **CUST-83**: A new reference gets a UUIDv7 and the customer id. `sync_unit_id` is the customer's unit. Empty optional fields are saved as `""`. `lib/queries/customers.ts:233-251`, `create_reference.tsx:59-65`
- **CUST-84**: The edit form is pre-filled from the reference. Saving overwrites name, email, phone, address and comments, and sets updated_at. `edit_reference.tsx:80-91`, `lib/queries/customers.ts:253-259`
- **CUST-85**: Deleting a reference asks for confirmation, then hard-deletes the row. When the reference is unknown it fails with "reference not found" (logged only). No permission check. `ReferenceCard/index.tsx:41-45,88-95`, `lib/queries/customers.ts:315-325`
- **CUST-86**: After add or edit succeeds the screen replaces itself with details. On failure a toast shows the message (fallback create/update error). `create_reference.tsx:67-74`, `edit_reference.tsx:68-74`
- **CUST-87**: There is no limit on the number of references per customer. `lib/queries/customers.ts:233`

## 6. Data

**Local tables (PowerSync)**
- `customers`: read (lists, details, duplicate check, verify-first local lookup), insert (create), update (edit). Columns: id, org_id, unit_id, city_id, consecutive (server-assigned), first_name, last_name, alias, document_type_id, document_number, birth_date (YYYY-MM-DD), email, phone_number, address, neighborhood, comments, is_active, created_at, updated_at, deleted_at, identity_locked_fields (CSV, server-managed). Local unique index on (org_id, document_number). `lib/powersync/schema.ts:70-104`
- `customer_references`: read, insert, update, hard delete. Columns: id, customer_id, city_id, name, email, phone_number, address, comments, created_at, updated_at, sync_unit_id. `schema.ts:117-131`
- `customer_files` (+ `attachments`): read only, joined in details, never displayed.
- `document_types`: read (id, country_id, name, code), filtered by the unit's country_id or a null country.
- `sales`: read (active-sale exclusion, history, has-active-sale), and `unit_cash` (current open cash).
- `units`: read (org, unit, city, country, `can_edit_customer`).

**API endpoints**: none directly. Verify-first and the post-create gate call `/identity-verification/mobile/*` (see identity-verification.md). Sync uploads happen through PowerSync.

**React Query keys**: `["customers", id]` (customer by id), `["customers", search]` (unused list), `["customersWithoutActiveSales", search]`, `["documentTypes"]`, `["reference", id]`, `["customer_has_active_sale", customerId]`. Mutations invalidate the `["customers"]` prefix only.

**AsyncStorage**: none in this feature (the identity policy cache is in identity-verification).

## 7. Offline / connectivity behavior

- Every customer and reference read and write is local and works fully offline. Changes upload through the PowerSync queue later.
- Duplicate detection runs only against locally synced customers. Two devices offline can create the same document. The final outcome depends on the server (open question).
- The `consecutive` (client ID) is assigned by the server, so a customer created offline shows its id prefix or "-" until synced.
- Verify-first and the post-create gate need network (see identity-verification.md). When offline, the organization's fallback applies.

## 8. Native / Expo touchpoints

- expo-router: `push` / `replace` / `back`, plus the `beforeRemove` listener that intercepts the iOS swipe and Android hardware back.
- Bottom sheet modal for the document type select. Native date picker for the birth date.
- Keyboard types: `phone-pad` (phone), `email-address` (email).
- KeyboardAvoidingView (iOS padding / Android height).

## 9. Open questions

1. Should duplicate detection on create and edit use the normalized document (same rule as the server / verify-first)? Today "1.023.456" and "1023456" can both exist when verify-first is off.
2. What does the server do when an uploaded customer has a duplicate document (rejected, merged)? Nothing in the app handles a sync rejection.
3. Should customers have photos or attachments? The `customer_files` table syncs but no UI uses it.
4. Should the document type be visibly required (the schema requires it, the label has no "*")?
5. Should phone and document have country-specific formats? The "+57" placeholder is hard-coded for Colombia.
6. Should deleting and adding references require `can_edit_customer` like editing does?
7. Should the duplicate check ignore inactive or soft-deleted customers?
8. After a verify-first "unverified, presale only" result, should the next credit be restricted to a presale without re-asking the gate? Today the `asPresale` flag is dropped.
9. What should the "Renew" label say for a customer who never had a loan?
10. Should the registered-customer list exclude customers who have a (finished) sale in the current cash, since tapping them only shows an error?
