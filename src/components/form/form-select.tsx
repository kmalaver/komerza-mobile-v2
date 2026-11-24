import {
  useField,
  type FormSchema,
  type FormStore,
  type PathValue,
  type RequiredPath,
  type ValidPath,
} from "@formisch/react-native";
import type * as v from "valibot";

import { Select, type SelectItem, type SelectProps } from "@/components/ui/select";

import { FormItem, type FormItemProps } from "./form-item";

type FieldValue<TSchema extends FormSchema, TFieldPath extends RequiredPath> = PathValue<
  v.InferInput<TSchema>,
  TFieldPath
>;

/** Only paths holding an id (string or number, possibly empty) can be bound to a select. */
type IdPath<TSchema extends FormSchema, TFieldPath extends RequiredPath> =
  FieldValue<TSchema, TFieldPath> extends string | number | null | undefined
    ? ValidPath<v.InferInput<TSchema>, TFieldPath>
    : never;

export type FormSelectProps<
  TSchema extends FormSchema,
  TFieldPath extends RequiredPath,
  TItem extends SelectItem,
> = {
  of: FormStore<TSchema>;
  path: IdPath<TSchema, TFieldPath>;
  label: string;
  /** Item ids must match the field's type (e.g. a `v.picklist` union). */
  items?: readonly (TItem & { id: NonNullable<FieldValue<TSchema, TFieldPath>> })[];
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
 * Select bound to a Formisch field. Opening the sheet marks the field touched
 * and closing it counts as blur, so `validate: "blur"` flags a required select
 * that was opened and dismissed without a choice.
 */
export function FormSelect<
  TSchema extends FormSchema,
  TFieldPath extends RequiredPath,
  TItem extends SelectItem,
>({
  of,
  path,
  label,
  description,
  optional,
  onValueChange,
  ...selectProps
}: FormSelectProps<TSchema, TFieldPath, TItem>) {
  // IdPath is only a call-site restriction; it's a ValidPath underneath.
  const field = useField<TSchema, TFieldPath>(of, {
    path: path as ValidPath<v.InferInput<TSchema>, TFieldPath>,
  });
  const error = field.errors?.[0];
  const { onFocus, onBlur } = field.props;

  return (
    <FormItem label={label} description={description} error={error} optional={optional}>
      <Select<TItem>
        {...selectProps}
        value={field.input as TItem["id"] | null | undefined}
        onValueChange={(value) => {
          field.onChange(value as typeof field.input);
          onValueChange?.(value);
        }}
        onOpenChange={(isOpen) => (isOpen ? onFocus() : onBlur())}
        invalid={error !== undefined}
        title={label}
        accessibilityLabel={label}
        accessibilityHint={error ?? description}
      />
    </FormItem>
  );
}
