---
name: forms
description: How forms are built in this app — React Hook Form + Valibot under the React Compiler, the Form* controls (FormInput, FormNumberInput, FormSelect, FormDatePicker), form screens (FormScreen, useFormSubmit, useDiscardGuard) and how to add a new control type. Use before creating or changing any form, form screen, form field, form schema or form control, or when form UI doesn't update (stale isDirty/errors/summaries).
---

# Forms

Forms use `react-hook-form` with `valibotResolver` (`@hookform/resolvers/valibot`) and Valibot schemas.

Reference screen: `src/features/sales/sale-form.tsx` (schema: `src/features/sales/sale-schema.ts`). Copy its structure: a cross-field rule (`v.forward` + `v.partialCheck`), side effects of a select in its `onValueChange` (never an effect), derived UI in `useWatch` children, two submit paths, and a confirmation + location step before saving.

## React Hook Form under the React Compiler

Mistakes here are **silent**: no error, no type error, the screen just stops updating.

**Why:** the object `useForm` returns (and `control`) **never changes identity**, and RHF only re-renders for state you subscribed to by reading it. The compiler assumes "same object → same result", so anything read through a stable object can be cached forever.

1. **Destructure at the call:** `const { control, formState, handleSubmit, setError, setFocus } = useForm(…)`. `formState` is a new object on each state change; `form.formState.isDirty` reads through the stable object and goes stale.
2. **Read `formState` properties during render** in the component that uses them (`formState.isDirty`, `formState.isSubmitting`, `formState.errors`): reading is what subscribes.
3. **Never call `watch()` or `getValues()` during render.** For a value read outside its control (summaries, conditional fields), use `useWatch({ control, name })`. A child that shows form state uses `useController`/`useWatch`/`useFormState` itself, or receives plain values as props — never `formState` or the `useForm` object.
4. **Event handlers, submit handlers and effects may use anything** (`getValues()`, `reset()`, `trigger()`…): they run at that moment, nothing is cached.
5. **Setup:** `mode: "onTouched"` (validate on first blur, then on every change) and a `defaultValues` that defines every text field (`""`) and nullable field (`null`), so `isDirty` has a baseline. Type the form as `useForm<v.InferInput<typeof Schema>, unknown, v.InferOutput<typeof Schema>>` so `handleSubmit` gets the parsed output.
6. **Server errors:** `useFormSubmit` catches them: API field errors go on the field, the rest become a user-facing message in `root.server`, which `FormScreen` shows. RHF clears it on the next submit. Never show a raw `error.message`.
7. **In `Form*` controls, destructure `useController`'s field** (`field: { ref, value, onChange, onBlur }`): the compiler treats an object holding `ref` as a ref and flags `field.onChange` during render.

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

## Schemas

| Field             | Schema input                                                                                                                                   | Default value                                | Form control                                                                                                                                                                                        |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Text              | `v.string()` (+ `v.trim()`, `v.nonEmpty("…")`…)                                                                                                | `""`                                         | `FormInput`                                                                                                                                                                                         |
| Number            | `v.number("Enter …")` + `v.integer()`/`v.minValue()`…                                                                                          | leave out (`undefined`)                      | `FormNumberInput` (`decimals`, `allowNegative`)                                                                                                                                                     |
| Select            | `v.picklist([...])`, or `v.number()`/`v.string()` for API ids (`v.nullish(…)` if clearable)                                                    | `null` or a default id                       | `FormSelect`                                                                                                                                                                                        |
| Date              | `v.pipe(v.string(), v.nonEmpty("…"), v.isoDate("…"))` — a `"YYYY-MM-DD"` string, never a `Date` (`v.nullish(…)` if clearable)                  | `""` or `null`                               | `FormDatePicker`                                                                                                                                                                                    |
| Number with − / + | Same as Number                                                                                                                                 | leave out, or a default                      | `FormStepperInput` (`min`, `max`, button labels)                                                                                                                                                    |
| Photos            | `v.pipe(v.array(PhotoSchema), v.maxLength(max))` (`@/shared/photos/photo`): existing files keep their `id`, new ones are compressed local URIs | `[]` (edit: existing files as `{ id, uri }`) | `FormPhotoInput` (`max`); `setFocus("photos")` opens the library/camera choice. New photos come back as compressed WebP local URIs: queue them with `prepareUpload(uri, { type, ...PHOTO_UPLOAD })` |

- **Numbers are numbers** in the schema — no `v.string()` + `v.toNumber()`. `NumberInput` does the parsing; an empty input is `undefined`, so the `v.number("…")` message is the "required" error.
- **Dates are `"YYYY-MM-DD"` strings**, so no time zone can shift the day. Parse and compare with `dayjs` (`dayjs("2026-11-29")` is local midnight; `new Date("2026-11-29")` is UTC — don't use it).
- **Export schema limits as constants** (`MAX_INSTALLMENTS`) when UI outside the schema needs them (summaries, `minDate`…).
- Messages are user-facing sentences from the translations, passed lazily so the schema can stay at module scope: `v.nonEmpty(() => getT().sales.validation.customerNameRequired)` (see AGENTS.md → i18n).

## Controls

Two layers, one pair per control type:

- **Base control** in `src/components/ui/` (`Input`, `NumberInput`, `Select`, `DatePicker`): styling and visual states only, no form knowledge. Use it directly when there's no form (search box, filter).
- **Form control** in `src/components/form/` (`FormInput`, `FormNumberInput`, `FormSelect`, `FormDatePicker`): takes `control` + `name` + `label`, binds the field with `useController`, and wraps the base control in `FormItem` (label, optional marker, description, error, accessibility). Other props pass through to the base control.

In screens, use the form control — never hand-wire `<Controller>` + label + error text. `name` is type-checked against the field's value type (a `FormInput` can't bind a number field).

Per-control notes:

- `FormSelect`: `items: { id, name }[]`, ids type-checked against the field. Bottom sheet + Legend List; accent-insensitive search shows above 10 items (`searchable` to force). `clearable` adds "Clear" in the sheet. Opening and closing without a choice counts as blur.
- `FormDatePicker`: native picker — calendar in a sheet on iOS (Done commits, swipe down cancels), Material 3 dialog on Android. `minDate`/`maxDate` as `"YYYY-MM-DD"` (inclusive) are the only way to disable days; single days (weekends, holidays) can't be. `locale` (BCP 47, defaults to the app language) sets the field text and the iOS calendar; the Android dialog follows the device language. `clearable` adds an (x) in the field. Compute "today" during render, not at module scope, so it doesn't go stale overnight.

Behavior every control already has — don't re-add it in screens:

- Shows `fieldState.error?.message`. With a resolver, RHF only sets errors on fields it validated (per `mode`) and on every field at submit, so no extra gating is needed.
- Receives `field.ref`, so `setFocus` and focus-on-first-error work. Pickers expose a `focus()` handle (`FieldHandle`) that opens them.
- **Known gap:** controls should disable themselves while the form submits (`useFormState({ control }).isSubmitting`), but the current `Form*` controls don't yet. If you touch them, add it in the form control, not in screens.

### Adding a new control type

A new control (switch, segmented control, multi-select…) gets its own base + `Form*` pair:

1. **Base control** in `src/components/ui/`: controlled `value` / `onValueChange`, `invalid`, `disabled`, accessibility props. A picker builds on the shared pieces:
   - `FieldTrigger` (`field-trigger.tsx`): the field-styled box that opens it — value text or custom content, icon, loading, clear button, invalid/disabled/open states. Expose `focus()` through `ref` (`FieldHandle`) with `useImperativeHandle`.
   - `Sheet` (`sheet.tsx`): native `@expo/ui` `BottomSheet` with the app background, optional title and `SheetHeaderButton`s; sizes to content or `fill`s the screen. Content only exists while open. `await dismissKeyboard()` before presenting.
   - Native controls come from `@expo/ui` (load the `expo:expo-ui` skill).
2. **Form control** in `src/components/form/`, copying `form-select.tsx` / `form-date-picker.tsx`:

```tsx
export function FormThing<
  TFieldValues extends FieldValues,
  TName extends FieldPathByValue<TFieldValues, ThingValue>,
>({
  control,
  name,
  label,
  description,
  optional,
  ...thingProps
}: FormThingProps<TFieldValues, TName>) {
  // Destructured: the compiler treats an object holding `ref` as a ref.
  const {
    field: { ref, value, onChange, onBlur },
    fieldState,
  } = useController({ control, name });
  const error = fieldState.error?.message;
  return (
    <FormItem
      label={label}
      description={description}
      error={error}
      optional={optional}
    >
      <Thing
        {...thingProps}
        ref={ref}
        value={value}
        onValueChange={onChange}
        onOpenChange={(isOpen) => {
          if (!isOpen) onBlur();
        }} // pickers: closing = blur
        invalid={error !== undefined}
        accessibilityLabel={label}
        accessibilityHint={error ?? description}
      />
    </FormItem>
  );
}
```

3. Add a row to the Schemas table above.

## Form screens

Every form screen is built from the same pieces in `src/components/form/` — don't re-implement them per screen.

| Piece                                                         | Does                                                                                                                                                                                                                                                                                                                                             |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `useFormSubmit({ handleSubmit, setError, fields, onSubmit })` | Validates (focuses the first invalid field), runs `onSubmit` once at a time, success/error haptics, maps thrown errors: `ApiError.fieldErrors` for `fields` → on the field; network → "Check your connection"; anything else → generic message + logged. Use the returned function for the header button and the last field's `onSubmitEditing`. |
| `useDiscardGuard(control, { title })`                         | Asks before leaving with unsaved input; blocks leaving while a save runs. Call the returned `allowLeave()` right before navigating away after a successful save.                                                                                                                                                                                 |
| `FormScreen control errorTitle`                               | `KeyboardAwareScrollView` + `KeyboardToolbar` + the save-error banner at the top (scrolls to it and announces it). Never RN `KeyboardAvoidingView`.                                                                                                                                                                                              |

```tsx
const { control, formState, handleSubmit, setError, setFocus } = useForm<Input, unknown, Output>({
  resolver: valibotResolver(Schema), defaultValues: DEFAULT_VALUES, mode: "onTouched",
});
const allowLeave = useDiscardGuard(control, { title: "Discard this sale?" });
const submit = useFormSubmit({
  handleSubmit, setError, fields: FIELDS,   // FIELDS = Object.keys(Schema.entries)
  onSubmit: async (values) => { const { id } = await create(values); allowLeave(); router.replace(…); },
});
<Stack.Screen options={{ headerRight: () => <SaveButton isSubmitting={formState.isSubmitting} onPress={submit} /> }} />
<FormScreen control={control} errorTitle="Couldn't save the sale.">
  {/* Form* controls */}
</FormScreen>
```

- How the save action looks and how fields are grouped is up to each screen. Keep the save action **enabled** (pressing it with invalid input shows the errors) and show progress while `formState.isSubmitting`.
- Chain text fields with `returnKeyType="next"`, `submitBehavior="submit"` and `onSubmitEditing={() => setFocus("next")}`; the last one submits.
- API calls throw `ApiError` (`src/shared/api/api-error.ts`) for non-2xx responses, with `fieldErrors` keyed by payload field, so `useFormSubmit` can show them on the form.
- Derived UI (summaries, conditional fields) goes in its own component with `useWatch`, so typing re-renders only it.

## Before calling a form done

`pnpm expo lint` and `pnpm exec tsc --noEmit`, then on a device check that every piece of form-derived UI actually changes:

- Type in each field and watch dependent text (summaries, enabled/disabled states).
- Trigger an error and fix it; it should clear as you fix it.
- Open and dismiss a required picker without choosing: the error shows.
- Press back with unsaved input: the discard prompt shows.
- Submit with an invalid field: it gets focus (pickers open).

If something doesn't update, look for a broken rule in "React Hook Form under the React Compiler" first.
