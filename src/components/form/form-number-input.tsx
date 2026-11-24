import {
  useController,
  type Control,
  type FieldPathByValue,
  type FieldValues
} from "react-hook-form";

import {
  NumberInput,
  type NumberInputProps,
} from "@/components/ui/number-input";

import { FormItem, type FormItemProps } from "./form-item";

export type FormNumberInputProps<
  TFieldValues extends FieldValues,
  TName extends FieldPathByValue<TFieldValues, number | undefined>,
> = {
  control: Control<TFieldValues, any, any>;
  /** Only fields whose value is a number can be bound to a number input. */
  name: TName;
  label: string;
} & Omit<FormItemProps, "label" | "error" | "children"> &
  Omit<
    NumberInputProps,
    "value" | "onChangeValue" | "onBlur" | "ref" | "invalid"
  >;

/**
 * Number input bound to a React Hook Form field whose schema input is a
 * number (`v.number()`), so schemas need no string-to-number conversion.
 * Empty is `undefined`, which `v.number("…")` reports with its message.
 * Read-only while the form is submitting.
 */
export function FormNumberInput<
  TFieldValues extends FieldValues,
  TName extends FieldPathByValue<TFieldValues, number | undefined>,
>({
  control,
  name,
  label,
  description,
  optional,
  editable,
  ...inputProps
}: FormNumberInputProps<TFieldValues, TName>) {
  // Destructured: the compiler treats an object holding `ref` as a ref, so
  // reading `field.onChange` during render would be flagged.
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
      <NumberInput
        {...inputProps}
        editable={editable !== false}
        ref={ref}
        value={value as number | undefined}
        onChangeValue={onChange}
        onBlur={onBlur}
        invalid={error !== undefined}
        accessibilityLabel={label}
        accessibilityHint={error ?? description}
      />
    </FormItem>
  );
}
