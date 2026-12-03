Expo/React Native mobile app. Prioritize mobile-first patterns, performance and cross-platform compatibility.

Write simple code. Do not overengineer: no speculative abstractions, no extra layers, options or config "just in case". Solve the problem at hand in the most direct way, and reuse what already exists.

## Expo APIs: don't trust your memory

Expo breaks APIs every SDK. Before touching any Expo, EAS or React Native API, read the `expo` major version in `package.json` and fetch `https://docs.expo.dev/versions/v<major>.0.0/`. For anything else start at https://docs.expo.dev/llms.txt and follow its links. (only if needed)

## Tooling

Use **pnpm**, only `pnpm-lock.yaml` is committed. Binaries: `pnpm exec` / `pnpm dlx`. EAS: `pnpm dlx eas-cli@latest <cmd>`.

```bash
pnpm expo install <package>   # always instead of `pnpm add`
pnpm expo start | pnpm expo lint | pnpm exec tsc --noEmit | pnpm test
pnpm dlx expo-doctor | pnpm expo install --fix
pnpm i18n:check               # when touching translations
pnpm icons                    # after adding an SVG to assets/icons/
```

Run lint, typecheck and tests before declaring a task done. After adding a native library, a dev build is needed (Expo Go won't do). Never create or edit `ios/` / `android/` by hand: configure via `app.json` and config plugins.

## Navigation and access

Expo Router; routes live in `src/app/` (only routes there, tests and shared code go elsewhere). Access is decided by two stores and enforced with `Stack.Protected` guards, never `<Redirect>` or navigation in effects:

- `features/pairing/pairing-store.ts`: device pairing, persisted token. Guard in `src/app/_layout.tsx` (unpaired → `/sync`).
- `features/lock/lock-store.ts`: local login, memory only, reset on pairing change. Guard in `src/app/(paired)/_layout.tsx` (unlocked with an open cash → `(paired)/(app)`, else `/unlock`, which shows the cash-closed dialog when unlocked without a cash).

Change state with store actions (`pair`/`unpair`, `unlock`/`lock`); guards navigate. New app screens go in `src/app/(paired)/(app)/`. To open a screen after unlock, set `pendingHref`.

Opening screens:

- A pressable whose only job is to open a screen (cards, shortcuts, "new" and "edit" buttons, menu rows) is a `<Link href={...} asChild>` around the component: `<Link href={{ pathname: "/operations/[id]", params: { id } }} asChild><MovementCard ... /></Link>`.
- In code (after a save, an unlock, a notification), use `router.navigate`, `router.replace` or `router.back()`.
- Never `router.push` (or `<Link push>`) for these. It always stacks a new screen, so a double tap opens the screen twice. `Link` and `navigate` reuse the screen when it's already on top. Use `push` only when a second copy of the same screen is the point. ESLint flags `router.push`; disable the rule on that line with a comment saying why.
- Components meant to sit in `<Link asChild>` take an optional `onPress` (Link supplies it) and pass it to their `Pressable`, like `Card`, `Button`, `MovementCard` and `Shortcut`. Pass them a style object, not an array (`Slot` rejects arrays).

- **Full lock** (`isUnlocked = false`): cold start or explicit "Lock"; resets navigation.
- **Soft lock** (`needsReauth`): set after returning from `background` past `LOCK_GRACE_MS`; shows `LockOverlay`, keeps navigation and forms. Don't use `lock()` for it.
- Operations that record where they happen (loans, applications, payments, missed payments) call `useOperationLocation(kind).acquire()` right before the local write and pass the result to the repository, which writes `geo_events` in the same transaction (`insertGeoEvent`). Show `<LocationChip mode={location.mode} />` on the form.
- Push notifications: OneSignal (Android only for now), started by `PushStarter` (`src/features/notifications/push-starter.tsx`) in the first idle moment after startup, with the SDK loaded by dynamic import. Keep it off the startup path; anything that needs it awaits `startPush()`. The inbox lives in `src/features/notifications/` (server list over an MMKV copy, device-only read status).
- Wrap anything that leaves the app and returns (camera/pickers, ID-verification SDK, share sheets, browser/maps/dialer/WhatsApp, permission prompts) in `withLockSuspended(() => ...)`. Not for ordinary in-app work.

## Data layer

`screens → <feature>.queries.ts (React Query) → <feature>.repository.ts / .service.ts → local DB | api-client`. Each layer talks only to the one below.

- Screens use the feature hooks, never repositories, the DB or `fetch`.
- `queries.ts` owns keys, `queryOptions`, `meta.tables`, `networkMode`, and `subscribed: useIsFocused()` for screen queries.
- Repositories (synced data) and services (online-only) expose an interface in `<feature>.types.ts` (camelCase, codes, ISO dates) and map rows/payloads at that boundary. Implementations are Drizzle over PowerSync, only inside repositories; photo file rows go through `@/shared/uploads/photo-files`.
- Reference: `src/features/sales/` and `src/features/operations/` (local), `src/features/pairing/pairing.*` (online-only).

| Kind               | How                                                                                      |
| ------------------ | ---------------------------------------------------------------------------------------- |
| Local (synced)     | Repository + local DB; defaults `networkMode: "always"`, `staleTime: Infinity`           |
| Online, can wait   | Service + `api`; `networkMode: "online"`                                                 |
| Online, user waits | Same, and disable the action with `useIsOnline()` + `t.common.errors.requiresConnection` |

- List the tables a query reads in `meta: { tables }`; DB changes call `invalidateTables(...)`. No manual invalidation or optimistic updates for local writes.
- Writes the server must approve: write locally with a status and let sync bring the verdict. Never "try the API, fall back to local".
- New row ids are UUIDv7 generated on device; multi-table writes in one transaction.
- API calls only through `api` (`src/shared/api/api-client.ts`); it throws `ApiError` (`code`, user-facing `message`, `fieldErrors`).

## Stack (don't add alternatives)

| Concern                                            | Use                                                                                           |
| -------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Lists                                              | `@legendapp/list` (never FlatList/FlashList/`.map()` in ScrollView for long data)             |
| Server state                                       | `@tanstack/react-query` (server-only calls must set `networkMode: "online"`)                  |
| Global state                                       | `zustand`, narrow selectors only                                                              |
| Forms                                              | `react-hook-form` + `@hookform/resolvers/valibot`; **load the `forms` skill first**           |
| Keyboard                                           | `react-native-keyboard-controller` (`KeyboardAwareScrollView`), never `KeyboardAvoidingView`  |
| Validation                                         | `valibot` (load the `valibot` skill; never Zod)                                               |
| Native controls (sheets, pickers, switches, menus) | `@expo/ui` (load `expo:expo-ui`)                                                              |
| Dates                                              | `dayjs` for math only; display via `@/shared/i18n/format`                                     |
| Images                                             | `expo-image`                                                                                  |
| Animation / gestures / haptics                     | `react-native-reanimated`, `react-native-gesture-handler`, `expo-haptics`                     |
| Icons                                              | `<Icon>` from `@/components/ui/icon` (never icon fonts, `@expo/vector-icons`, `expo-symbols`) |
| i18n                                               | `@/shared/i18n` (in-house; never i18next etc.)                                                |

## Design system

Source of truth: Figma file "Komerza New". **Load the `figma-screen` skill before building or restyling any screen/component from Figma.** Light-only, system font.

- Tokens live only in `src/shared/theme/` (`colors`, `typography`, `spacing`, `shadows`, `sizes`; `palette.ts` is read only by `colors.ts`). No hardcoded colors, font sizes or magic spacing elsewhere. Pick colors by role (`theme.colors.text.muted`). A value shared by components becomes a token; a one-off stays a named module constant.
- Styles: `const styles = themed((theme) => StyleSheet.create({...}))`, defined outside the component, no inline style objects (compose: `[styles.box, active && styles.boxActive]`; only truly dynamic values inline).
- Text: always `Text` from `@/components/ui/text`, never RN `Text` or font props in stylesheets.
- Reuse `src/components/ui/` (barrel `index.ts`) and `src/components/navigation/` before writing a new look; new shared components follow the Figma component of the same name.
- Already there besides the basics: `MovementCard`, `MovementRow` (compact read-only activity line), `CardMenu` (outlined row that opens a screen), `Tabs`, `EmptyState` (lists and their empty/error states), `DataText` (detail views), `ActionBar` (bottom actions; `ActionBarSteps` for wizards, with `useDiscardGuard(control, { onBack })` so back goes to the previous step), `Shortcut` (with `badge`), `IconState`, `Radio`, `FormPhotoInput` / `PhotoStrip` (photos, picked through `@/shared/photos/pick-photos`), `showToast(message)` for a confirmation after a save, `MainPageHeader` (module name + `HeaderActions`) for tab roots, `SellCard` / `SellCardHeader` (a loan or application in a list, a customer header), `DataRow` (icon + label ··· value lines), `ProgressBar`, `Chip` (toggleable filters), `SelectionButtons` (exclusive choices in a row), `StepperInput` / `FormStepperInput` (− / + number), and `IconState` with semaphore tones (`size="sm"`). The Figma → code map is in the `figma-screen` skill.
- Icons: `<Icon name="home" size="md" color="active" />`. To add one, export the SVG to `assets/icons/<material_name>.svg` and run `pnpm icons` (never edit `icons.generated.ts`).
- Confirmations: `await confirm({ title, description })`, not `Alert.alert`.
- Haptics: always `haptics` from `@/shared/haptics`, never `expo-haptics` directly (ESLint enforces it). It respects the user's "Vibración" setting (Preferencias), which is on by default. They mark how an action ended:
  - `haptics.selection()` when a choice changes (tabs, select, date).
  - `haptics.success()` when an action worked (save, delete, open/close cash, pairing accepted).
  - `haptics.warning()` when it stopped for a reason the user can act on (pending uploads, permission denied, not paired yet, saving without photos).
  - `haptics.error()` when it failed.
  - Forms already get these from `useFormSubmit`; add them to other actions in the handler, not in effects. Never haptics for live state while typing.
- Splash: if you change the native splash image/size/color, update `NATIVE_TILE_SIZE` and the overlay color in `AnimatedSplash` to match.

## i18n

Languages: `es` (source/fallback), `en`, `pt-BR`. Use product terms from [docs/i18n/GLOSSARY.md](docs/i18n/GLOSSARY.md): **Crédito / Loan / Empréstimo** (never "venta/sale"), **Unidad / Unit** (never "ruta/route"), **Semi-monthly** (never "biweekly"). Code, routes and API keep their names.

```tsx
const t = useT(); // components
<Text>{t.sales.installmentSummary(count, formatMoney(each), frequency)}</Text>; // values/plurals are functions
getT().common.errors.network; // outside React
v.nonEmpty(() => getT().sales.validation.customerNameRequired); // valibot: lazy message
```

- Files: `src/shared/i18n/locales/<lng>/<namespace>.ts`. `en`/`pt-BR` end with `satisfies typeof es`. A new namespace needs a file per language plus a lazy getter in each `locales/<lng>/index.ts`.
- Plurals: `isOne(language, n)` inside the message function. Never concatenate sentence fragments.
- No translated text at module scope; build option lists/label maps during render.
- Formatting via `@/shared/i18n/format` (`formatNumber`, `formatDate`, `formatMoney`); no `Intl.*` in components, no `formatToParts`. Native pickers use `useIntlLocale()`.
- Never store translated text in the DB: store codes and user input.
- Server messages (`ApiError`) are shown as is, with a translated fallback. Language choice: `setLanguagePreference(...)`.

## React and performance

- **React Compiler is on.** Don't add `useMemo`/`useCallback`/`React.memo` unless profiling or a stable effect dependency requires it (comment why). Follow the Rules of React; treat `react-hooks` lint errors as bugs. Don't contort code for the compiler, and don't use `"use no memo"` except for a confirmed bug.
- **Effects only for syncing with external systems** (see https://react.dev/learn/you-might-not-need-an-effect). Not for derived data, event handling, resetting state (use `key`), notifying parents, effect chains, data fetching (use React Query) or one-time init. Always clean up, list all dependencies, never silence `exhaustive-deps`.
- Keep state local and minimal; treat it as immutable; stable `key`s from data, never indexes.
- Module-scope constants and pure helpers; no heavy work in render or during scroll/gestures.
- Animations on the UI thread (Reanimated).
- Legend List
- **Forms mistakes are silent:** destructure `useForm` (`const { control, formState } = useForm()`), never read `form.formState.*`, and use `useWatch` instead of `watch()`/`getValues()` in render. Reference screen: `src/features/sales/sale-form.tsx`.
- No `console.log` in frequently-run paths.

## Testing

Jest (`jest-expo`) + React Native Testing Library v14. **RNTL v14 differs from most examples:** `render`, `renderHook`, `fireEvent`, `act` are async (always `await`) and only host elements are in the tree. Read `node_modules/@testing-library/react-native/docs/guides/llm-guidelines.md` before writing RNTL tests.

- Tests sit next to the code (`foo.test.ts`), never inside `src/app/`.
- Priority: pure logic, stores, query hooks against an in-memory repository mock (jest has no SQLite; see `sales.queries.test.tsx`), then components by what the user sees.
- React Query: wrap with `QueryWrapper` and call `resetQueryClient()` in `afterEach` (`src/shared/testing/query-wrapper.tsx`).
- Native modules are mocked in `jest.setup.ts`. Mock `expo-router` per file when a hook needs `useIsFocused`; variables inside a `jest.mock` factory must start with `mock`.
