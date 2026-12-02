import { useController, type Control, type FieldPathByValue, type FieldValues } from "react-hook-form";

import { StepperInput, type StepperInputProps } from "@/components/ui/stepper-input";

import { FormItem, type FormItemProps } from "./form-item";

export type FormStepperInputProps<
  TFieldValues extends FieldValues,
  TName extends FieldPathByValue<TFieldValues, number | undefined>,
> = {
  control: Control<TFieldValues, any, any>;
  name: TName;
  label: string;
} & Omit<FormItemProps, "label" | "error" | "children"> &
  Omit<StepperInputProps, "value" | "onChangeValue" | "onBlur" | "ref" | "invalid">;

/** Whole number with − / + buttons, bound to a number field (like FormNumberInput). */
export function FormStepperInput<
  TFieldValues extends FieldValues,
  TName extends FieldPathByValue<TFieldValues, number | undefined>,
>({ control, name, label, description, optional, ...inputProps }: FormStepperInputProps<TFieldValues, TName>) {
  // Destructured: the compiler treats an object holding `ref` as a ref.
  const {
    field: { ref, value, onChange, onBlur },
    fieldState,
  } = useController({ control, name });
  const error = fieldState.error?.message;

  return (
    <FormItem label={label} description={description} error={error} optional={optional}>
      <StepperInput
        {...inputProps}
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
