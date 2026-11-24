import {
  useController,
  type Control,
  type FieldPathByValue,
  type FieldPathValue,
  type FieldValues,
} from "react-hook-form";

import { Select, type SelectItem, type SelectProps } from "@/components/ui/select";

import { FormItem, type FormItemProps } from "./form-item";

export type FormSelectProps<
  TFieldValues extends FieldValues,
  TName extends FieldPathByValue<TFieldValues, string | number | null | undefined>,
  TItem extends SelectItem,
> = {
  control: Control<TFieldValues, any, any>;
  /** Only fields holding an id (string or number, possibly empty) can be bound to a select. */
  name: TName;
  label: string;
  /** Item ids must match the field's type (e.g. a `v.picklist` union). */
  items?: readonly (TItem & { id: NonNullable<FieldPathValue<TFieldValues, TName>> })[];
  /** Extra side effect after the field changes, e.g. resetting a dependent field. */
  onValueChange?: (value: TItem["id"] | null) => void;
} & Omit<FormItemProps, "label" | "error" | "children"> &
  Omit<
    SelectProps<TItem>,
    | "items"
    | "value"
    | "onValueChange"
    | "onOpenChange"
    | "invalid"
    | "title"
    | "accessibilityLabel"
    | "accessibilityHint"
  >;

/**
 * Select bound to a React Hook Form field. Closing the sheet counts as blur,
 * so `mode: "onTouched"` flags a required select that was opened and
 * dismissed without a choice.
 */
export function FormSelect<
  TFieldValues extends FieldValues,
  TName extends FieldPathByValue<TFieldValues, string | number | null | undefined>,
  TItem extends SelectItem,
>({
  control,
  name,
  label,
  description,
  optional,
  onValueChange,
  ...selectProps
}: FormSelectProps<TFieldValues, TName, TItem>) {
  const { field, fieldState } = useController({ control, name });
  const error = fieldState.error?.message;

  return (
    <FormItem label={label} description={description} error={error} optional={optional}>
      <Select<TItem>
        {...selectProps}
        value={field.value as TItem["id"] | null | undefined}
        onValueChange={(value) => {
          field.onChange(value);
          onValueChange?.(value);
        }}
        onOpenChange={(isOpen) => {
          if (!isOpen) field.onBlur();
        }}
        invalid={error !== undefined}
        title={label}
        accessibilityLabel={label}
        accessibilityHint={error ?? description}
      />
    </FormItem>
  );
}
