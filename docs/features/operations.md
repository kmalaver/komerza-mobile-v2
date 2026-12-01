# Operations (Cash movements & expense requests)

## 1. Purpose
Record manual cash movements of the open cash session — expenses ("Gastos"), withdrawals ("Retiros") and incomes ("Ingresos") — with category, amount, comments and photos; edit/delete them while the session is open; or submit them as "pre-egresos" (expense requests) for office review and follow their status.

## 2. Legacy files
- `src/app/(main)/(tabs)/operations.tsx` — operations tab (action cards, list, chips, detail sheet)
- `src/app/(main)/(operations)/_layout.tsx` — headerless stack
- `src/app/(main)/(operations)/create.tsx` — create route (category param)
- `src/app/(main)/(operations)/edit/[id].tsx` — edit route
- `src/screens/operations/MovementForm/index.tsx` — shared create/edit form
- `src/screens/operations/CardMovement/index.tsx`, `styled.ts` — list card (also used by pre-discharges)
- `src/app/(main)/(more)/pre_discharges.tsx` — expense requests list
- `src/hooks/useCash.ts` — `useListCashMovements`, `useListPreMovements`, `useGetCashMovementById`, `useCreateCashMovement`, `useCreatePreMovement`, `useUpdateCashMovement`, `useDeleteCashMovement`, `useListMovementTypesByCategory`, `useCurrentExpense`, `useCurrentCashOffline`
- `src/lib/queries/cash.ts` — `createCashMovement`, `createPreMovement`, `updateCashMovement`, `deleteCashMovement`, `listCashMovements`, `listPreMovements`, `listMovementTypesByCategory`, `getCashMovementById`, `getCurrentExpense`, `getCurrentCashOffline`
- `src/lib/queries/files.ts` — `attachEntityFiles`, `deleteEntityFiles`
- `src/lib/queries/units.ts` — `getUnit` (spending limits, country)
- `src/hooks/useUnits.ts` — `useUnit`
- `src/utils/files.ts` — `processFileUri`, `generateStandardFilePath`, `mapEntityFiles`, `transformAttachmentToFileData`
- `src/components/AttachmentManager/index.tsx`, `src/components/ImageUploader/index.tsx`, `ActionCard`, `FilterChips`, `Modal`, `BottomSheet`, `TextField`, `Toast`
- `src/constants/settings.tsx:35-38` — "More" menu entry for pre-discharges
- `src/lib/notifications/pendingRoute.ts:27-28` — `pre_movement_review` notification route
- `src/i18n/labels.ts` — `movementCategoryLabel`, `reviewStatusLabel`
- `src/locales/*/cash.json` (`operations`, `movement`, `form`, `expenseRequests`)

## 3. Screens

### 3.1 Operations tab — `/(main)/(tabs)/operations`
- Shows: header; three action cards (Gasto, Retiro, Ingreso); "Actividad reciente"; search box; category chips with counts; list of movement cards (icon + category label, movement type name, review-status chip if any, amount, date-time, eye button).
- Detail bottom sheet (full height): title "Movimiento"; type, amount, description (movement type name), comments, photos (or "No hay fotos adjuntas"); buttons "Editar" and "Eliminar".
- Loading: full spinner on first load. Empty: "No hay movimientos." Error: none (query errors become empty list).

### 3.2 Create movement — `/(main)/(operations)/create?category=expense|withdrawal|income`
- Shows: back header "Operaciones"; title = category label; fields "Descripción*" (movement type select in bottom sheet), "Valor*" (currency, digits only), "Comentarios*" (textarea), attachments; bottom bar: total label per category with formatted amount, limit warnings (expense only), "Guardar movimiento", "Enviar a estudio".
- Loading: spinner while movement types load. Errors: toast.
- "No images" modal: "Movimiento sin imágenes" → "Agregar imágenes" / "Continuar sin imágenes".

### 3.3 Edit movement — `/(main)/(operations)/edit/[id]`
- Same form prefilled; primary button "Actualizar movimiento"; no "Enviar a estudio"; existing photos listed, deletable only if added during the current cash.
- Loading: spinner (also forever if the movement does not exist).

### 3.4 Expense requests — `/(main)/(more)/pre_discharges`
- Shows: header, back + title "Pre-egresos", search box, list of request cards (same card as operations, with status chip).
- Detail sheet: type, amount, description, comments, status (Pendiente/Aprobado/Rechazado), reject reason when rejected, photos. Read-only.
- Loading: spinner. Empty: blank list (no message). No pull-to-refresh.

## 4. Flows

### 4.1 Create a movement
1. Operations tab → tap Gasto / Retiro / Ingreso → push `/(main)/(operations)/create?category=<cat>`.
2. Pick movement type, enter amount, comments, optional photos.
3. Tap "Guardar movimiento" → if no photos: modal; "Agregar imágenes" opens gallery, "Continuar sin imágenes" proceeds.
4. Local insert → `replace("/(main)/(tabs)/operations")`.

### 4.2 Submit an expense request (pre-egreso)
1. Same form → "Enviar a estudio" → (no-photo modal) → local pre-movement insert with status pending → replace to operations tab.
2. Office reviews; status/reject reason sync down; push `pre_movement_review` opens `/(main)/(more)/pre_discharges`.
3. More menu → "Pre-egresos" → list → tap eye to see details.

### 4.3 Edit a movement
1. Operations tab → eye → sheet → "Editar" → sheet closes → push `/(main)/(operations)/edit/[id]` with `id`.
2. Change fields/photos → "Actualizar movimiento" → local update → replace to operations tab.

### 4.4 Delete a movement
1. Operations tab → eye → sheet → "Eliminar" → immediate local delete (no confirmation) → sheet closes.

## 5. Spec items

### List
- **OPS-01** The list shows movements of the current open cash that have a movement type (payment movements are excluded), newest first, with their type and files. `src/lib/queries/cash.ts:279-304`
- **OPS-02** Without an open cash the list query fails and the screen shows the empty message. `src/lib/queries/cash.ts:280-282`, `src/hooks/useCash.ts:172-178`
- **OPS-03** Search input is debounced 800 ms. `src/app/(main)/(tabs)/operations.tsx:87-91`
- **OPS-04** Search (trimmed, case-insensitive substring) matches movement type name, comments, movement id, amount as string, movement type (`income`/`outcome`) or category. `src/lib/queries/cash.ts:306-323`
- **OPS-05** Category chips: expense, withdrawal and income are always shown (even at 0); `sale` is shown only when its count > 0; counts are over the searched list. `src/app/(main)/(tabs)/operations.tsx:37-42,93-123`
- **OPS-06** Category chips are multi-select OR; none selected = no filter. `src/app/(main)/(tabs)/operations.tsx:103-109,125-128`
- **OPS-07** Action cards open create with `category=expense|withdrawal|income`. `src/app/(main)/(tabs)/operations.tsx:130-140`
- **OPS-08** Card icon/label by movement type category (income ↑, expense, withdrawal ↓); any other category (e.g. `sale`) is shown as expense. `src/screens/operations/CardMovement/index.tsx:35-48`
- **OPS-09** Card shows a review chip only when the row has a status: approved=success, rejected=error, anything else=pending/warning. `src/screens/operations/CardMovement/index.tsx:50-66`
- **OPS-10** Detail sheet shows category label (fallback expense), amount, movement type name or "-", comments or "-", photos or "No hay fotos adjuntas". `src/app/(main)/(tabs)/operations.tsx:210-224`

### Delete
- **OPS-11** "Eliminar" deletes immediately (no confirmation); on success the sheet closes; on error nothing is shown (logged only). `src/app/(main)/(tabs)/operations.tsx:153-161`
- **OPS-12** Delete requires an open cash and that the movement belongs to it ("errors:movement.deleteOtherCash"); missing movement → "not found". Files are not deleted. `src/lib/queries/cash.ts:256-277`
- **OPS-13** Delete/edit are offered for every listed movement regardless of category (a `sale` movement with a movement type would be editable/deletable; device-created disbursements have none and are not listed). `src/app/(main)/(tabs)/operations.tsx:226-237`

### Create / form
- **OPS-14** The create route accepts category expense | income | withdrawal; anything else falls back to expense. `src/app/(main)/(operations)/create.tsx:6-14`
- **OPS-15** Category → movement direction: expense → outcome, income → income, withdrawal → outcome. `src/screens/operations/MovementForm/index.tsx:46-50,110`
- **OPS-16** Movement type options: active types of the category whose country is the unit's country or null, sorted by name; refetched on mount. `src/lib/queries/cash.ts:375-390`, `src/screens/operations/MovementForm/index.tsx:131-135,168-170`
- **OPS-17** Validation: movement type required; amount ≤ 99,999,999 (digits only, no decimals); comments required, max 250 chars. `src/screens/operations/MovementForm/index.tsx:54-72`, `src/components/TextField/index.tsx:90-93`
- **OPS-18** Data-layer create validation: open cash required; amount > 0; amount ≤ 999,999,999. `src/lib/queries/cash.ts:81-89`
- **OPS-19** Created movement stores org, unit, cash, advisor (from stored unit data), direction, category, movement type, comments as description, amount, created_at now (ISO UTC). `src/lib/queries/cash.ts:91-108`, `src/screens/operations/MovementForm/index.tsx:201-212`
- **OPS-20** Daily expense amount limit (expense only, when unit `daily_spending_amount_limit` > 0): if spent + entered (edit: spent − original + entered) > limit, a warning "El total de gastos (X) excede el límite diario (Y)" shows and save is disabled. `src/screens/operations/MovementForm/index.tsx:269-275,336-342,352`
- **OPS-21** "Spent" = sum and count of current-cash movements whose movement type category is expense. `src/lib/queries/cash.ts:557-578`
- **OPS-22** Daily expense count limit (expense only, `daily_spending_quantity_limit` > 0): create is disabled when count + 1 > limit; edit when count > limit; warning "Has alcanzado el límite de N gasto(s) por día". `src/screens/operations/MovementForm/index.tsx:277-280,343-349,352`
- **OPS-23** Save is disabled while the form is invalid or a limit is exceeded. `src/screens/operations/MovementForm/index.tsx:350-354`
- **OPS-24** Before saving (save or submit-for-review), if there are no new photos and no remaining existing photos, a modal asks to add images (opens gallery) or continue without. `src/screens/operations/MovementForm/index.tsx:239-253,367-387`
- **OPS-25** Photos are stored after the movement insert, each queued for upload under `movements` and linked to the movement with metadata (size, uploader, content type, original name). `src/lib/queries/cash.ts:120-143`
- **OPS-26** Create success: form reset, photos cleared, `replace` to operations tab; failure: toast "Error al registrar el movimiento" (actual error not shown). `src/screens/operations/MovementForm/index.tsx:227-236`
- **OPS-27** Bottom total shows the entered amount formatted with the category-specific label. `src/screens/operations/MovementForm/index.tsx:335`
- **OPS-28** Back clears photos and form, then navigates back. `src/screens/operations/MovementForm/index.tsx:195-199`

### Expense request (pre-movement)
- **OPS-29** "Enviar a estudio" is offered only on create, is not disabled by limits, and creates a `pre_movements` row with status `pending` (same fields, no category column), plus photos under `pre_movements`. `src/screens/operations/MovementForm/index.tsx:255-265,355-357`, `src/lib/queries/cash.ts:148-210`
- **OPS-30** Pre-movement validation: open cash; amount > 0; amount ≤ 999,999,999. `src/lib/queries/cash.ts:153-165`
- **OPS-31** A pre-movement does not change the cash balance or the expense counters. `src/lib/queries/cash.ts:44-57,557-567`

### Edit
- **OPS-32** Edit loads the movement by id and pre-fills type id, amount, comments; category = movement type category (fallback expense). `src/app/(main)/(operations)/edit/[id].tsx:11-31`
- **OPS-33** Update validation: open cash; amount > 0 and ≤ 999,999,999 only when a truthy amount is sent; movement must exist and belong to the current cash ("errors:movement.editOtherCash"). `src/lib/queries/cash.ts:212-236`
- **OPS-34** Update overwrites amount, comments, movement type, direction and category from the form. `src/lib/queries/cash.ts:240-248`
- **OPS-35** Existing photos can be removed only if their `created_at ≥ cash.opened_at`; removals and new photos are applied after the row update. `src/screens/operations/MovementForm/index.tsx:147-150,324-332`, `src/lib/queries/cash.ts:251-253`
- **OPS-36** Update success → `replace` to operations tab; failure → toast "Error al actualizar el movimiento". `src/screens/operations/MovementForm/index.tsx:217-225`
- **OPS-37** After create/update/delete, movement list, cash, offline cash and cash summary queries are refreshed (create-request also refreshes pre-movements). `src/hooks/useCash.ts:71-98,200-226`

### Expense requests list
- **OPS-38** Lists pre-movements of the current cash, newest first, with type and files; same 800 ms debounced search fields as OPS-04. `src/lib/queries/cash.ts:329-373`, `src/app/(main)/(more)/pre_discharges.tsx:69,76-80`
- **OPS-39** Detail shows status label (approved/rejected, anything else pending) and, when rejected, the office's reject reason as-is (or "-"). `src/app/(main)/(more)/pre_discharges.tsx:130-148`
- **OPS-40** A `pre_movement_review` notification routes to the expense requests screen. `src/lib/notifications/pendingRoute.ts:27-28`

## 6. Data
- PowerSync read: `unit_cash`, `unit_cash_movements`, `unit_cash_movement_files` (+ attachments), `movement_types` (`category`, `is_active`, `country_id`), `pre_movements`, `pre_movement_files`, `units` (`daily_spending_amount_limit`, `daily_spending_quantity_limit`, `country_id`).
- PowerSync write: `unit_cash_movements` (insert/update/delete), `unit_cash_movement_files` (insert/delete), `pre_movements` (insert), `pre_movement_files` (insert), attachment queue.
- API: none directly (sync only).
- Query keys: `["cash_movements", search]`, `["pre_movements", search]`, `["cash_movement", id]`, `["movement_types", category]`, `["current_expense"]`, `["cash_offline"]`, `["cash"]`, `["resume_cash"]`.
- AsyncStorage: `@data_unit` (`advisor_id`).
- Enums: category `expense|income|withdrawal` (form), also `sale|payment` in data; direction `income|outcome`; review status `pending|approved|rejected`.

## 7. Offline / connectivity behavior
- Fully local; create/edit/delete/request work offline and sync later. Review results arrive by sync and push.
- Photos are queued in the attachment queue and uploaded when online.

## 8. Native / Expo touchpoints
- expo-image-picker (camera/gallery permissions), expo-image-manipulator, expo-file-system, @gorhom/bottom-sheet, push notifications (review routing).

## 9. Open questions
- Should `sale` movements (loan disbursements) be editable/deletable here? Doing so desyncs the loan from the cash.
- Are expense limits meant to be enforced only client-side? Should "Enviar a estudio" be the intended escape when a limit is exceeded?
- Which max amount is correct: 99,999,999 (form) or 999,999,999 (data)?
- Should withdrawals/incomes have their own limits?
- Should a pre-movement be editable/cancellable by the collector while pending?
- Should deleting require confirmation and also delete attached files?
