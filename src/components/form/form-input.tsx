import {
  useField,
  type FormSchema,
  type FormStore,
  type PathValue,
  type RequiredPath,
  type ValidPath,
} from "@formisch/react-native";
import type * as v from "valibot";

import { Input, type InputProps } from "@/components/ui/input";

import { FormItem, type FormItemProps } from "./form-item";

/** Only paths whose input is a string can be bound to a text input. */
type StringPath<TSchema extends FormSchema, TFieldPath extends RequiredPath> =
  PathValue<v.InferInput<TSchema>, TFieldPath> extends string | undefined
    ? ValidPath<v.InferInput<TSchema>, TFieldPath>
    : never;

export type FormInputProps<TSchema extends FormSchema, TFieldPath extends RequiredPath> = {
  of: FormStore<TSchema>;
  path: StringPath<TSchema, TFieldPath>;
  label: string;
} & Omit<FormItemProps, "label" | "error" | "children"> &
  // Wired by the field; everything else (keyboardType, returnKeyType, ...) passes through.
  Omit<InputProps, "value" | "onChangeText" | "onFocus" | "onBlur" | "ref" | "invalid">;

/**
 * Text input bound to a Formisch field: label, description, error message and
 * accessibility are handled here, so screens only pass `of`, `path`, `label`.
 *
 * Reads field state as properties (`field.input`, `field.errors`), never via
 * `getInput`/`getErrors`, so it stays reactive under the React Compiler.
 */
export function FormInput<TSchema extends FormSchema, TFieldPath extends RequiredPath>({
  of,
  path,
  label,
  description,
  optional,
  ...inputProps
}: FormInputProps<TSchema, TFieldPath>) {
  // StringPath is only a call-site restriction; it's a ValidPath underneath.
  const field = useField<TSchema, TFieldPath>(of, {
    path: path as ValidPath<v.InferInput<TSchema>, TFieldPath>,
  });
  const error = field.errors?.[0];

  return (
    <FormItem label={label} description={description} error={error} optional={optional}>
      <Input
        {...inputProps}
        {...field.props}
        value={field.input as string | undefined}
        invalid={error !== undefined}
        accessibilityLabel={label}
        accessibilityHint={error ?? description}
      />
    </FormItem>
  );
}
