This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Package manager: pnpm

This project uses **pnpm**. Never use `npm`, `npx`, `yarn`, or `bun` — use `pnpm` to run scripts and `pnpm exec` / `pnpm dlx` to run binaries. Only `pnpm-lock.yaml` should be committed; never create `package-lock.json`, `yarn.lock`, or `bun.lock`.

## Commands

```bash
pnpm install                     # install dependencies
pnpm expo install <package>      # ALWAYS use instead of `pnpm add` — resolves SDK-compatible versions
pnpm expo start                  # start the dev server
pnpm expo lint                   # lint
pnpm exec tsc --noEmit           # typecheck
pnpm test                        # unit/component tests (Jest)
pnpm dlx expo-doctor             # diagnose dependency and config issues
pnpm expo install --fix          # fix incompatible package versions
```

When docs show `npx <cmd>`, translate it: use `pnpm exec <cmd>` for binaries installed in the project, or `pnpm dlx <cmd>` for one-off tools that are not.

Run lint, typecheck and tests (`pnpm test`) before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Session, guards & app lock

Access is decided by two stores and enforced with `Stack.Protected` guards — never with `<Redirect>` or navigation inside effects:

- `src/features/pairing/pairing-store.ts` — device pairing (the "sync" step). Persisted token; set once per install and rarely changes.
- `src/features/lock/lock-store.ts` — local login, plus `withLockSuspended`. Memory only, and reset to locked whenever the pairing changes.

| State | Where the user is | Guard lives in |
| --- | --- | --- |
| Not paired (no token) | `/sync` | `src/app/_layout.tsx` |
| Paired, locked | `/unlock` | `src/app/(paired)/_layout.tsx` |
| Unlocked, cash closed | `/cash-closed` | `src/app/(paired)/_layout.tsx` |
| Unlocked, cash open | `(paired)/(app)` — tabs and every app screen | `src/app/(paired)/_layout.tsx` |

- To move between states, call a store action (`pair`/`unpair` on the pairing store, `unlock`/`lock` on the lock store); the guards do the navigation. When a guard turns false its screens' history is removed.
- New app screens go under `src/app/(paired)/(app)/`, where they are protected automatically. Anything that needs the synced local DB must live under `(paired)/`.
- To open a screen after unlock (e.g. a tapped notification), set `pendingHref`; don't navigate directly while locked.

There are two kinds of lock:

- **Full lock** (`isUnlocked = false`): cold start (never persisted) and the explicit "Lock" action. Goes through the guard to `/unlock` and **resets navigation**.
- **Soft lock** (`needsReauth = true`): set automatically when the app returns from `background` (not `inactive`) after `LOCK_GRACE_MS`. Shows `LockOverlay` over the current screen and **keeps navigation and in-progress forms**. Don't use `lock()` for this case.

### `withLockSuspended`

On Android, anything that opens another activity backgrounds the app, and on return the soft lock would cover the screen mid-flow. Wrap those calls:

```ts
const result = await withLockSuspended(() => ImagePicker.launchCameraAsync());
```

Use it for: camera and image/document pickers, the identity-verification SDK, share sheets, opening the browser/maps/dialer/WhatsApp when the user is expected to come back, and system permission prompts or settings screens. Don't use it for ordinary in-app work, and don't wrap long-running work that doesn't leave the app — it only skips the next lock.

## Data layer

One direction, and each layer only talks to the one below it:

```
screens  →  <feature>.queries.ts (React Query)  →  <feature>.repository.ts / <feature>.service.ts  →  local DB | api-client
```

- **Screens** use the feature's hooks (`useSales`, `useCreateSale`). Never a repository, the DB, Drizzle or `fetch`.
- **`<feature>.queries.ts`** owns query keys, `queryOptions` factories, `meta.tables`, `networkMode`, and `subscribed: useIsFocused()` for screen queries.
- **`<feature>.repository.ts`** (synced data) or **`<feature>.service.ts`** (online-only calls): an interface in app types (`<feature>.types.ts`, camelCase, codes, ISO dates) plus the implementation in use. Map DB rows / API payloads at this boundary. Today they are dummies (`*.dummy.ts`); the local DB will be Drizzle over PowerSync, used only inside repositories.

`src/features/sales/` is the reference for local data, `src/features/pairing/pairing.*` for an online-only call.

Every operation is one of:

| Kind | Example | How |
| --- | --- | --- |
| Local (synced data) | loans, payments, customers, cash | Repository reads/writes the local DB; PowerSync uploads. Client defaults: `networkMode: "always"`, `staleTime: Infinity` |
| Online, can wait | sending a receipt | Service + `api`; `networkMode: "online"` (pauses offline, resumes later) |
| Online, user waits | pairing, identity verification | Service + `api`; `networkMode: "online"`, and disable the action with `useIsOnline()` + `t.common.errors.requiresConnection` |

- **Freshness of local data:** each query lists the tables it reads in `meta: { tables }`. A DB change calls `invalidateTables(...)` (`src/shared/data/invalidate-tables.ts`), which marks those queries stale. So local mutations never invalidate by hand, and never use optimistic updates (the local write is the update).
- **Writes the server must approve** (limits, credit rules): write locally with a status; the server's verdict comes back through sync. Never "try the API, fall back to local".
- **Ids** of new rows are generated on the device (UUIDv7); multi-table writes go in one transaction.
- **API calls** go through `api` (`src/shared/api/api-client.ts`) only: it adds the token, `Accept-Language`, a timeout, and throws `ApiError` (`code`, user-facing `message`, `fieldErrors`).

## Testing

Jest (`jest-expo` preset) + React Native Testing Library v14. `pnpm test` (or `pnpm test:watch`).

**RNTL v14 differs from most examples online:** `render`, `renderHook`, `fireEvent`, `act`, `rerender` and `unmount` are async (always `await` them), and only host elements are in the tree. Before writing or changing RNTL tests, read `node_modules/@testing-library/react-native/docs/guides/llm-guidelines.md` and prefer those package docs over memory.

- **Where:** next to the code, `foo.ts` → `foo.test.ts`. **Never inside `src/app/`**: every file there becomes a route.
- **What to test, in order of value:** pure logic (schemas, formatting, parsing), stores (state transitions), query hooks against the dummy repositories, then components through what the user sees.
- **Queries:** `getByRole` → `getByLabelText` → `getByText`; `testID` last. Interact with `userEvent.setup()`, not `fireEvent`. Assert with RNTL matchers (`toBeOnTheScreen`, `toHaveDisplayValue`, `toBeDisabled`…).
- **React Query:** wrap with `QueryWrapper` and call `resetQueryClient()` in `afterEach` (`src/shared/testing/query-wrapper.tsx`). It's the app's real client, so tests exercise the real defaults and `invalidateTables`.
- **Mocks:** native modules jest-expo doesn't cover are mocked once in `jest.setup.ts` (MMKV, keyboard controller, expo-network). Mock `expo-router` per test file when a hook needs `useIsFocused`; variables used inside a `jest.mock` factory must be prefixed `mock`.
- Intl in tests is Node's ICU, not Hermes: test our rules (symbol, decimals, which locale), not ICU details.

Run `pnpm test` with lint and typecheck before declaring a task done.

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `pnpm dlx eas-cli@latest <command>`; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Project stack

Use these libraries for their concerns — don't add alternatives:

| Concern | Library | Notes |
| --- | --- | --- |
| Lists | `@legendapp/list` | See Performance → Lists |
| Server state / data fetching | `@tanstack/react-query` | All data, local DB and network, goes through queries/mutations. Defaults (`src/shared/query-client.ts`) are for local data (`networkMode: "always"`); server-only calls must set `networkMode: "online"` |
| Client/global state | `zustand` | Always read with selectors |
| Forms | `react-hook-form` + `@hookform/resolvers/valibot` | Load the `forms` skill first |
| Keyboard handling | `react-native-keyboard-controller` | `KeyboardProvider` is in the root layout. Forms use `KeyboardAwareScrollView` (+ `KeyboardToolbar`), never RN `KeyboardAvoidingView` or `automaticallyAdjustKeyboardInsets` |
| Validation / schemas | `valibot` | Load the `valibot` skill first; never add Zod |
| Native UI controls (sheets, pickers, switches, menus) | `@expo/ui` | Load the `expo:expo-ui` skill first |
| Dates | `dayjs` | Date math only — never add moment/date-fns, never load dayjs locales (display goes through `@/shared/i18n/format`) |
| Images | `expo-image` | Never the React Native `Image` |
| Animations / gestures | `react-native-reanimated`, `react-native-gesture-handler` | |
| Haptics | `expo-haptics` | |
| Icons | `<Icon>` (`@/components/ui/icon`, `react-native-svg`) | Material Symbols from the Figma library; see "Design system". Never add icon fonts, `@expo/vector-icons` or `expo-symbols` |
| Translations, number/date/money formatting | `@/shared/i18n` (in-house) | See "i18n"; never add i18next, react-intl, Lingui… |

## Design system

Source of truth: the Figma file "Komerza New" (app page "Login - Home - alertas - Perfil", Foundations and component pages). **Load the `figma-screen` skill before building or restyling any screen or component from Figma**: it has the Figma page/node map, the MCP workflow, the Figma → token/component mapping, what to ignore, and how to verify on the emulator. The app is light-only and uses the system font (SF Pro / Roboto) with Figma's sizes and weights.

- **Tokens** live in `src/shared/theme/` and nowhere else: `palette.ts` (raw hex, read only by `colors.ts`), `colors.ts` (semantic, named like the Figma variables: `text.*`, `surface.*`, `border.*`, `icon.*`, `state.*`, `brand.*`), `typography.ts` (`h2` … `bodyXSmall` × weights), `spacing.ts` (spacing and radius, Figma names in comments), `shadows.ts`, `sizes.ts` (control heights, icon sizes, tab bar, borders, hit slop). `theme.opacity.disabled` for disabled controls.
- **No hardcoded colors, font sizes or magic spacing** outside `src/shared/theme/`. Pick colors by role (`theme.colors.text.muted`), never by hue. A value used by more than one component becomes a token in `sizes.ts`; a one-off layout constant stays a named module-level constant in its file (`const LOGO_HEIGHT = 32`). `0`, `StyleSheet.hairlineWidth` and percentages are fine inline.
- **Build stylesheets with `themed()`**: `const styles = themed((theme) => StyleSheet.create({ ... }))`.
- **Text:** always `Text` from `@/components/ui/text` (`variant`, `weight`, `color`, `align`), never React Native's `Text` or a `fontSize`/`fontWeight`/`color` in a stylesheet.
- **Base components** (`src/components/ui/`, barrel in `index.ts`): `Text`, `Icon`, `Button` (primary mint / secondary outlined / tertiary blue), `IconButton`, `Input`, `PasswordInput`, `Select`, `DatePicker`, `NumberInput`, `Sheet`, `Dialog` + `confirm()`, `Card`, `Tag` / `CountBadge`, `Avatar`, `Divider`, `Logo`, `Screen`. Field controls share `field.ts` (`fieldStyles`). Navigation pieces (`AppTabBar`, `AppHeader`, `MainPageHeader`) are in `src/components/navigation/`. Reuse or extend these before writing a new look; a new shared component follows the Figma component of the same name.
- **Icons:** `<Icon name="home" size="md" color="active" />`. Names are a typed union of the SVGs in `assets/icons/` (exported from the Figma "Icons y logo" page). To add one: export it from Figma as SVG into `assets/icons/<material_name>.svg`, then run `pnpm icons` to regenerate `src/components/ui/icon/icons.generated.ts` (never edit that file). Only plain-path SVGs are supported.
- **Confirmations:** `if (await confirm({ title, description })) …` (`ConfirmDialog` is mounted in the root layout), not `Alert.alert`, for in-app decisions.
- **Navigation chrome:** tabs use expo-router `Tabs` with the custom `AppTabBar` (`(tabs)/_layout.tsx`, icons in `TAB_ICONS`); pushed screens get `AppHeader` from the `(app)` Stack's `screenOptions` (title from `options.title`, right action from `headerRight`). Tab roots draw their own header inside `Screen` (`MainPageHeader` or the logo row on Home).
- **Brand assets:** logos are `Logo` (`variant`: `horizontal` | `vertical` | `isotype`, path data in `logo/logo-paths.ts`). App icon, adaptive icon, monochrome icon and splash PNGs in `assets/images/` and `assets/expo.icon` are rendered from the same Figma paths; native changes need a new build (`pnpm expo prebuild --clean`).
- **Splash:** the native splash (app.json: 96 px tile on `#F9FAFA`) is replaced on first draw by `AnimatedSplash` (`src/components/splash/`), an identical copy that plays the brand intro and fades out once the app is ready (`SplashScreenController` decides readiness). If you change the native splash image, size or color, update `NATIVE_TILE_SIZE` and the overlay color to match, or the handover will jump. Its exit is decided on the UI thread (`useAnimatedReaction`): animation-end callbacks don't reliably reach React here.

## i18n

Languages: `es` (source and fallback), `en`, `pt-BR`. Built in-house for low-end devices: only the active language is ever loaded, and inside it only the namespaces a screen has read. Product terms come from [docs/i18n/GLOSSARY.md](docs/i18n/GLOSSARY.md): the user sees **Crédito / Loan / Empréstimo**, never "venta/sale"; **Unidad / Unit**, never "ruta/route"; "Quincenal" is **Semi-monthly**, never "biweekly". Code, routes and API keep their names (`sale`, `sales/new`).

```tsx
const t = useT();                                   // components: re-renders only on a language change
<Text>{t.sales.form.customerName}</Text>
t.sales.installmentSummary(count, formatMoney(each), frequency)   // values and plurals are functions
t.common.frequency[code]                            // labels for codes from the DB/API
getT().common.errors.network                        // outside React, read at use time
v.nonEmpty(() => getT().sales.validation.customerNameRequired)   // valibot: lazy message, schema stays at module scope
```

- **Files:** `src/shared/i18n/locales/<lng>/<namespace>.ts`, one namespace per feature/area (`common`, `nav`, `sales`, `settings`…). `es` is plain objects; each `en`/`pt-BR` file ends with `satisfies typeof es`, so `tsc` fails on a missing key, an extra key or a wrong parameter. New namespace: a file per language plus a getter in each `locales/<lng>/index.ts` (copy an existing one; those getters `require()` lazily, the only place allowed to).
- **Plurals:** `isOne(language, n)` from `plural.ts` inside the message function (Hermes has no `Intl.PluralRules`; no polyfill). Never concatenate sentence fragments in components.
- **No translated text at module scope** (option lists, label maps): build them during render from `t`.
- **Formatting** (`@/shared/i18n/format`): `formatNumber` and `formatDate` follow the app language; `formatMoney` follows the unit's country (`setMoneyCountry(units.country_id)` in `money.ts`, COP / es-CO until then). Formatters are cached; don't create `Intl.*` objects in components, and never use `formatToParts` (not on iOS). Native pickers get the locale from `useIntlLocale()`.
- **Never write translated text to the local DB:** store codes and user input, translate when showing.
- **API:** every request sends `Accept-Language: getLanguage()`, so server messages and pushes come back translated. Show the server's user-facing message as is (`ApiError`), with a translated fallback.
- **Language choice:** `setLanguagePreference("system" | language)` (Settings → Language). Saved in `deviceStorage` (`src/shared/device-storage.ts`, MMKV) and read synchronously at startup; "system" follows the phone, including Android's per-app language (`supportedLocales` in `app.json`).
- `pnpm i18n:check` checks the glossary's forbidden words; run it with lint and typecheck when touching translations.

## Performance

Performance is a first-class requirement on mobile. Write code that avoids unnecessary work and re-renders by default.

### React Compiler is enabled

`experiments.reactCompiler` is on in `app.json`, so components and hooks are memoized automatically.

- **Don't add `useMemo`, `useCallback`, or `React.memo` by default.** The compiler handles it. Add manual memoization only when profiling shows a real problem the compiler doesn't solve, or when a value is used as an effect dependency and must be stable — and leave a comment explaining why.
- **The compiler only optimizes code that follows the Rules of React** (see "Writing correct React"). Code that mutates props/state, reads refs during render, or breaks hook rules is silently skipped and loses all automatic memoization. Treat `react-hooks` lint errors as bugs.
- Don't use `"use no memo"` unless working around a confirmed compiler bug, with a comment linking the reason.
- **Don't contort code to make the compiler accept it.** If a component isn't compiled only because of a compiler limitation (not a Rules of React violation), leave it: it still works, it just isn't auto-memoized. Write normal, idiomatic React first; only restructure for the compiler when profiling shows that component matters.

### Forms

**Load the `forms` skill before creating or changing any form, form screen, form schema or form control.** It covers React Hook Form under the React Compiler, the `Form*` controls, `FormScreen` / `useFormSubmit` / `useDiscardGuard`, and how to add a control type. `src/app/(paired)/(app)/sales/new.tsx` is the reference screen.

The one rule to know without it: mistakes are **silent** — destructure `useForm` (`const { control, formState, … } = useForm(…)`), never read `form.formState.*`, and never call `watch()`/`getValues()` during render (use `useWatch`), or the UI goes stale with no error.

### General rules

- **Styles:** Always use `StyleSheet.create` defined outside the component. No inline style objects (`style={{ ... }}`). For values that depend on props or state, keep the static part in the stylesheet and compose: `style={[styles.box, isActive && styles.boxActive]}`. Only truly dynamic values (e.g. an animated or measured number) may be passed inline.
- **Don't recreate objects on every render:** Constants, config objects, arrays, and pure helper functions that don't depend on props/state belong at module scope, not inside the component body.
- **Lists:** Use **Legend List** (`@legendapp/list`) for every list — never `FlatList`, `SectionList`, `FlashList`, or `.map()` inside a `ScrollView` for long or unbounded data.
  - Import from `@legendapp/list/react-native` (`LegendList`, `LegendListRenderItemProps`, `LegendListRef`). Use `@legendapp/list/reanimated` for an animated list and `@legendapp/list/section-list` for sectioned data.
  - Always provide a stable `keyExtractor` based on item IDs, and an `estimatedItemSize` close to the real average (or `getFixedItemSize` when sizes are known). Use `getItemType` when the list mixes very different item layouts.
  - Enable `recycleItems` for large lists of simple items. Recycled item components are reused for different data, so item-local state must use `useRecyclingState` / `useRecyclingEffect` (or no local state at all); plain `useState` will leak between items.
  - For chat-style lists, use `alignItemsAtEnd` and `maintainScrollAtEnd` instead of `inverted`.
  - Read the package README/types in `node_modules/@legendapp/list` or https://www.legendapp.com/open-source/list before using an API you're unsure of — the v3 API differs from older versions.
- **Images:** Use `expo-image` for caching and performance. Size images appropriately.
- **Animations:** Use Reanimated and run animations on the UI thread; never drive animations with `setState`.
- **State placement:** Keep state as local as possible. Read zustand stores with narrow selectors (`useStore((s) => s.cart.count)`), never the whole store. Avoid putting frequently changing values in context near the root.
- **Avoid heavy work during render or on the JS thread** while interacting (scrolling, gestures, transitions). Defer non-urgent work.
- **Imports:** Import only what you use; avoid pulling in large libraries for small utilities.
- **Never leave `console.log`** in committed code paths that run frequently (render, scroll, list items).

## Writing correct React

Follow current React idioms. Read https://react.dev/learn/you-might-not-need-an-effect before adding any `useEffect`.

Effects are only for **synchronizing with external systems** (subscriptions, native modules, timers, network connections, imperative APIs). Do **not** use `useEffect` for:

- **Deriving data from props or state** — compute it during render (wrap in `useMemo` only if expensive). Never mirror props/state into another state with an effect.
- **Handling user events** — put the logic in the event handler (`onPress`, `onSubmit`, etc.), not in an effect that reacts to a state flag.
- **Resetting state when a prop changes** — pass a `key` to the component instead, or adjust state during render.
- **Notifying parents of state changes** — call the parent callback in the same event handler that updates the state.
- **Chains of effects** that set state to trigger other effects — compute everything in the event handler or during render.
- **Fetching data** — use React Query (`useQuery` / `useMutation`), never fetch-in-effect. Don't copy query data into local state or a zustand store; read it from the query.
- **App initialization that should run once** — run it at module scope or guard it, not in a component effect that may run twice in Strict Mode.

When an effect is genuinely needed:

- Always return a cleanup function for subscriptions, listeners, and timers.
- Include all reactive dependencies; never silence `react-hooks/exhaustive-deps`. If the dependency list is a problem, restructure the code (move values outside the component, into the effect, or use `useEffectEvent` for non-reactive logic).

Other rules:

- Follow the Rules of Hooks: call hooks only at the top level of components and custom hooks, never conditionally.
- Keep components pure: no side effects or mutation of props/state during render.
- Treat state as immutable; always produce new objects/arrays when updating.
- Use stable, unique `key`s from data — never array indexes for lists that can change.
- Prefer a minimal set of state; avoid redundant or duplicated state.
- Extract reusable logic into custom hooks instead of duplicating effects across components.

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `pnpm expo run:ios|android` locally, or `pnpm dlx eas-cli@latest build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md
