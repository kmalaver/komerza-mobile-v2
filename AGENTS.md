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
pnpm dlx expo-doctor             # diagnose dependency and config issues
pnpm expo install --fix          # fix incompatible package versions
```

When docs show `npx <cmd>`, translate it: use `pnpm exec <cmd>` for binaries installed in the project, or `pnpm dlx <cmd>` for one-off tools that are not.

Run lint and typecheck before declaring any task done.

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

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `pnpm dlx eas-cli@latest <command>`; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Project stack

Use these libraries for their concerns — don't add alternatives:

| Concern | Library | Notes |
| --- | --- | --- |
| Lists | `@legendapp/list` | See Performance → Lists |
| Server state / data fetching | `@tanstack/react-query` | All network data goes through queries/mutations |
| Client/global state | `zustand` | Always read with selectors |
| Forms | `react-hook-form` + `@hookform/resolvers/valibot` | See "React Hook Form and the React Compiler" |
| Keyboard handling | `react-native-keyboard-controller` | `KeyboardProvider` is in the root layout. Forms use `KeyboardAwareScrollView` (+ `KeyboardToolbar`), never RN `KeyboardAvoidingView` or `automaticallyAdjustKeyboardInsets` |
| Validation / schemas | `valibot` | Load the `valibot` skill first; never add Zod |
| Native UI controls (sheets, pickers, switches, menus) | `@expo/ui` | Load the `expo:expo-ui` skill first |
| Dates | `dayjs` | Never add moment/date-fns |
| Images | `expo-image` | Never the React Native `Image` |
| Animations / gestures | `react-native-reanimated`, `react-native-gesture-handler` | |
| Haptics | `expo-haptics` | |
| Icons | `expo-symbols` | |

## Performance

Performance is a first-class requirement on mobile. Write code that avoids unnecessary work and re-renders by default.

### React Compiler is enabled

`experiments.reactCompiler` is on in `app.json`, so components and hooks are memoized automatically.

- **Don't add `useMemo`, `useCallback`, or `React.memo` by default.** The compiler handles it. Add manual memoization only when profiling shows a real problem the compiler doesn't solve, or when a value is used as an effect dependency and must be stable — and leave a comment explaining why.
- **The compiler only optimizes code that follows the Rules of React** (see "Writing correct React"). Code that mutates props/state, reads refs during render, or breaks hook rules is silently skipped and loses all automatic memoization. Treat `react-hooks` lint errors as bugs.
- Don't use `"use no memo"` unless working around a confirmed compiler bug, with a comment linking the reason.
- **Don't contort code to make the compiler accept it.** If a component isn't compiled only because of a compiler limitation (not a Rules of React violation), leave it: it still works, it just isn't auto-memoized. Write normal, idiomatic React first; only restructure for the compiler when profiling shows that component matters.

### React Hook Form and the React Compiler

Forms use `react-hook-form` with `valibotResolver` from `@hookform/resolvers/valibot`. Mistakes here are **silent**: no error, no type error, the screen just stops updating.

**Why:** the object `useForm` returns (and `control`) **never changes identity**, and RHF only re-renders for state you subscribed to by reading it. The compiler assumes "same object → same result", so anything read through a stable object can be cached forever.

**Rules:**

1. **Destructure at the call:** `const { control, formState, handleSubmit, setError, setFocus } = useForm(…)`. `formState` is a new object on each state change; `form.formState.isDirty` reads through the stable object and goes stale.
2. **Read `formState` properties during render** in the component that uses them (`formState.isDirty`, `formState.isSubmitting`, `formState.errors`): reading is what subscribes.
3. **Never call `watch()` or `getValues()` during render.** For a value read outside its control (summaries, conditional fields), use `useWatch({ control, name })`. A child that shows form state uses `useController`/`useWatch`/`useFormState` itself, or receives plain values as props — never `formState` or the `useForm` object.
4. **Event handlers, submit handlers and effects may use anything** (`getValues()`, `reset()`, `trigger()`…): they run at that moment, nothing is cached.
5. **Setup:** `mode: "onTouched"` (validate on first blur, then on every change) and a `defaultValues` that defines every text field (`""`) and nullable field (`null`), so `isDirty` has a baseline. Type the form as `useForm<v.InferInput<typeof Schema>, unknown, v.InferOutput<typeof Schema>>` so `handleSubmit` gets the parsed output.
6. **Server errors:** `useFormSubmit` catches them: API field errors go on the field, the rest become a user-facing message in `root.server`, which `FormScreen` shows. RHF clears it on the next submit. Never show a raw `error.message`.
7. In `Form*` controls, destructure `useController`'s field (`field: { ref, value, onChange, onBlur }`): the compiler treats an object holding `ref` as a ref and flags `field.onChange` during render.

```tsx
// ✅ live
const { control, formState } = useForm(…);
const isDirty = formState.isDirty;                 // or useFormState({ control }).isDirty in a child
function Summary({ control }) {                    // own component: only it re-renders while typing
  const [amount, frequency] = useWatch({ control, name: ["amount", "frequency"] });
  return <Text>{getSummary(amount, frequency)}</Text>;
}

// ❌ stale or never subscribed
const form = useForm(…);
const isDirty = form.formState.isDirty;
const summary = getSummary(watch("amount"));
<SaveButton formState={formState} />   // child reads formState.isSubmitting
const { errors } = useFormState({ control }); errors.root?.server   // `errors` is mutated in place; read the path in one expression
```

**Before calling a form done**, check on device that every piece of form-derived UI actually changes: type in each field and watch dependent text (summaries, enabled/disabled states), trigger an error and fix it, press back with unsaved input, and submit with an invalid field. If something doesn't update, look for a broken rule above first.

### Form components

Two layers, one pair per control type:

- **Base control** in `src/components/ui/` (e.g. `Input`): styling and visual states only, no form knowledge. Use it directly when there's no form (search box, filter).
- **Form control** in `src/components/form/` (e.g. `FormInput`): takes `control` + `name` + `label`, binds the field with `useController`, and wraps the base control in `FormItem` (label, optional marker, description, error, accessibility). Other props pass through to the base control.

In screens, use the form control — don't hand-wire `<Controller>` + label + error text. A new control type (picker, switch, …) gets its own base + `Form*` pair and reuses `FormItem`.

| Field | Schema input | Form control |
| --- | --- | --- |
| Text | `v.string()` | `FormInput` (`name` must be a string field) |
| Number | `v.number("Enter …")` + `v.integer()`/`v.minValue()`… | `FormNumberInput` (`name` must be a number field; `decimals`, `allowNegative`) |
| Select | `v.picklist([...])`, or `v.number()`/`v.string()` for API ids (`v.nullish(…)` if clearable) | `FormSelect` (`items: { id, name }[]`, ids type-checked against the field; bottom sheet + Legend List; accent-insensitive search shows above 10 items, `searchable` to force) |

Form controls show `fieldState.error?.message`. With a resolver, RHF only sets errors on the fields it validated (per `mode`) and on every field at submit, so no extra gating is needed. Pass `field.ref` to the control so `setFocus` and focus-on-first-error work; a control without a TextInput exposes a `focus()` handle (`Select` opens its sheet). Form controls disable themselves while the form submits (`useFormState({ control }).isSubmitting`); screens don't pass `editable`/`disabled` for that.

### Form screens

Every form screen is built from the same pieces in `src/components/form/` — don't re-implement them per screen. `src/app/(paired)/(app)/sales/new.tsx` is the reference.

| Piece | Does |
| --- | --- |
| `useFormSubmit({ handleSubmit, setError, fields, onSubmit })` | Validates (focuses the first invalid field), runs `onSubmit` once at a time, success/error haptics, maps thrown errors: `ApiError.fieldErrors` for `fields` → on the field; network → "Check your connection"; anything else → generic message + logged. Use the returned function for the header button and the last field's `onSubmitEditing`. |
| `useDiscardGuard(control, { title })` | Asks before leaving with unsaved input; blocks leaving while a save runs. Call the returned `allowLeave()` right before navigating away after a successful save. |
| `FormScreen control errorTitle` | `KeyboardAwareScrollView` + `KeyboardToolbar` + the save-error banner at the top (scrolls to it and announces it). |

How the save action looks and how fields are grouped is up to each screen. Keep the save action enabled (pressing it with invalid input shows the errors) and show progress while `formState.isSubmitting`.

```tsx
const { control, formState, handleSubmit, setError, setFocus } = useForm<Input, unknown, Output>({ resolver, defaultValues, mode: "onTouched" });
const allowLeave = useDiscardGuard(control, { title: "Discard this sale?" });
const submit = useFormSubmit({
  handleSubmit, setError, fields: FIELDS,
  onSubmit: async (values) => { const { id } = await create(values); allowLeave(); router.replace(…); },
});
<Stack.Screen options={{ headerRight: () => <SaveButton isSubmitting={formState.isSubmitting} onPress={submit} /> }} />
<FormScreen control={control} errorTitle="Couldn't save the sale.">
  {/* Form* controls */}
</FormScreen>
```

API calls throw `ApiError` (`src/shared/api/api-error.ts`) for non-2xx responses, with `fieldErrors` keyed by payload field, so `useFormSubmit` can show them on the form. Export schema limits as constants (`MAX_INSTALLMENTS`) when UI outside the schema needs them.

Number fields are numbers in the schema — no `v.string()` + `v.toNumber()`. `NumberInput` does the parsing, and an empty input is `undefined`, so the `v.number("…")` message is the "required" error.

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
