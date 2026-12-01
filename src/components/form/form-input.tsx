import {
  useController,
  type Control,
  type FieldPathByValue,
  type FieldValues
} from "react-hook-form";

import { Input, type InputProps } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";

import { FormItem, type FormItemProps } from "./form-item";

export type FormInputProps<
  TFieldValues extends FieldValues,
  TName extends FieldPathByValue<TFieldValues, string | undefined>,
> = {
  control: Control<TFieldValues, any, any>;
  /** Only fields whose value is a string can be bound to a text input. */
  name: TName;
  label: string;
} & Omit<FormItemProps, "label" | "error" | "children"> &
  // Wired by the field; everything else (keyboardType, returnKeyType, ...) passes through.
  Omit<InputProps, "value" | "onChangeText" | "onBlur" | "ref" | "invalid">;

/**
 * Text input bound to a React Hook Form field: label, description, error
 * message and accessibility are handled here, so screens only pass
 * `control`, `name`, `label`.
 *
 * `secureTextEntry` renders a PasswordInput (hidden text + eye button).
 *
 * The field's `ref` reaches the TextInput, so `setFocus` and focus-on-error work.
 * Read-only while the form is submitting.
 */
export function FormInput<
  TFieldValues extends FieldValues,
  TName extends FieldPathByValue<TFieldValues, string | undefined>,
>({
  control,
  name,
  label,
  description,
  optional,
  editable,
  secureTextEntry,
  ...inputProps
}: FormInputProps<TFieldValues, TName>) {
  // Destructured: the compiler treats an object holding `ref` as a ref, so
  // reading `field.onChange` during render would be flagged.
  const {
    field: { ref, value, onChange, onBlur },
    fieldState,
  } = useController({ control, name });
  const error = fieldState.error?.message;
  const Field = secureTextEntry ? PasswordInput : Input;

  return (
    <FormItem
      label={label}
      description={description}
      error={error}
      optional={optional}
    >
      <Field
        {...inputProps}
        editable={editable !== false}
        ref={ref}
        value={value as string | undefined}
        onChangeText={onChange}
        onBlur={onBlur}
        invalid={error !== undefined}
        accessibilityLabel={label}
        accessibilityHint={error ?? description}
      />
    </FormItem>
  );
}
