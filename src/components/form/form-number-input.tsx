import {
  useField,
  type FormSchema,
  type FormStore,
  type PathValue,
  type RequiredPath,
  type ValidPath,
} from "@formisch/react-native";
import type * as v from "valibot";

import { NumberInput, type NumberInputProps } from "@/components/ui/number-input";

import { FormItem, type FormItemProps } from "./form-item";

/** Only paths whose input is a number can be bound to a number input. */
type NumberPath<TSchema extends FormSchema, TFieldPath extends RequiredPath> =
  PathValue<v.InferInput<TSchema>, TFieldPath> extends number | undefined
    ? ValidPath<v.InferInput<TSchema>, TFieldPath>
    : never;

export type FormNumberInputProps<TSchema extends FormSchema, TFieldPath extends RequiredPath> = {
  of: FormStore<TSchema>;
  path: NumberPath<TSchema, TFieldPath>;
  label: string;
} & Omit<FormItemProps, "label" | "error" | "children"> &
  Omit<NumberInputProps, "value" | "onChangeValue" | "onFocus" | "onBlur" | "ref" | "invalid">;

/**
 * Number input bound to a Formisch field whose schema input is a number
 * (`v.number()`), so schemas need no string-to-number conversion. Empty is
 * `undefined`, which `v.number("…")` reports with its message.
 */
export function FormNumberInput<TSchema extends FormSchema, TFieldPath extends RequiredPath>({
  of,
  path,
  label,
  description,
  optional,
  ...inputProps
}: FormNumberInputProps<TSchema, TFieldPath>) {
  // NumberPath is only a call-site restriction; it's a ValidPath underneath.
  const field = useField<TSchema, TFieldPath>(of, {
    path: path as ValidPath<v.InferInput<TSchema>, TFieldPath>,
  });
  const error = field.errors?.[0];
  // Drop the string onChangeText; NumberInput reports parsed numbers instead.
  // Spread the rest rather than reading `field.props.ref`, which the React
  // Compiler treats as a ref read during render and refuses to compile.
  const { onChangeText, ...elementProps } = field.props;

  return (
    <FormItem label={label} description={description} error={error} optional={optional}>
      <NumberInput
        {...inputProps}
        {...elementProps}
        value={field.input as number | undefined}
        onChangeValue={(value) => field.onChange(value as typeof field.input)}
        invalid={error !== undefined}
        accessibilityLabel={label}
        accessibilityHint={error ?? description}
      />
    </FormItem>
  );
}
