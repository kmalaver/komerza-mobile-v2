import {
  useController,
  type Control,
  type FieldPathByValue,
  type FieldValues
} from "react-hook-form";

import { DatePicker, type DatePickerProps } from "@/components/ui/date-picker";

import { FormItem, type FormItemProps } from "./form-item";

export type FormDatePickerProps<
  TFieldValues extends FieldValues,
  TName extends FieldPathByValue<TFieldValues, string | null | undefined>,
> = {
  control: Control<TFieldValues, any, any>;
  /** Only fields holding a "YYYY-MM-DD" string (possibly empty) can be bound to a date picker. */
  name: TName;
  label: string;
  /** Runs after the picker closes, to continue the keyboard flow (e.g. `setFocus` the next field). */
  onClose?: () => void;
} & Omit<FormItemProps, "label" | "error" | "children"> &
  Omit<
    DatePickerProps,
    | "ref"
    | "value"
    | "onValueChange"
    | "onOpenChange"
    | "invalid"
    | "title"
    | "accessibilityLabel"
    | "accessibilityHint"
  >;

/**
 * Date picker bound to a React Hook Form field. Closing the picker counts as
 * blur, so `mode: "onTouched"` flags a required date that was opened and
 * dismissed without a choice.
 *
 * The field's `ref` reaches the DatePicker, whose `focus()` opens it, so
 * `setFocus` and focus-on-first-error take the user to the choice.
 */
export function FormDatePicker<
  TFieldValues extends FieldValues,
  TName extends FieldPathByValue<TFieldValues, string | null | undefined>,
>({
  control,
  name,
  label,
  description,
  optional,
  onClose,
  ...pickerProps
}: FormDatePickerProps<TFieldValues, TName>) {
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
      <DatePicker
        {...pickerProps}
        ref={ref}
        value={value as string | null | undefined}
        onValueChange={onChange}
        onOpenChange={(isOpen) => {
          if (isOpen) return;
          onBlur();
          onClose?.();
        }}
        invalid={error !== undefined}
        title={label}
        accessibilityLabel={label}
        accessibilityHint={error ?? description}
      />
    </FormItem>
  );
}
