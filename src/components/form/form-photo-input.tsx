import {
  useController,
  type Control,
  type FieldPathByValue,
  type FieldValues,
} from "react-hook-form";

import { PhotoInput, type PhotoInputProps } from "@/components/ui/photo-input";
import type { Photo } from "@/shared/photos/photo";

import { FormItem, type FormItemProps } from "./form-item";

export type FormPhotoInputProps<
  TFieldValues extends FieldValues,
  TName extends FieldPathByValue<TFieldValues, Photo[]>,
> = {
  control: Control<TFieldValues, any, any>;
  /** Only fields holding `Photo[]` (`v.array(PhotoSchema)`) can be bound. */
  name: TName;
  label: string;
} & Omit<FormItemProps, "label" | "error" | "children"> &
  Omit<PhotoInputProps, "ref" | "value" | "onValueChange" | "onOpenChange" | "accessibilityHint">;

/**
 * Photos bound to a React Hook Form field. The field's `ref` reaches the
 * input, whose `focus()` opens the library/camera choice, so
 * `setFocus(name)` takes the user there. Like Figma, the label only shows
 * once there are photos.
 */
export function FormPhotoInput<
  TFieldValues extends FieldValues,
  TName extends FieldPathByValue<TFieldValues, Photo[]>,
>({ control, name, label, description, optional, ...inputProps }: FormPhotoInputProps<TFieldValues, TName>) {
  // Destructured: the compiler treats an object holding `ref` as a ref.
  const {
    field: { ref, value, onChange, onBlur },
    fieldState,
  } = useController({ control, name });
  const error = fieldState.error?.message;
  const photos = value as Photo[];

  return (
    <FormItem
      label={photos.length > 0 ? label : undefined}
      description={description}
      error={error}
      optional={optional}
    >
      <PhotoInput
        {...inputProps}
        ref={ref}
        value={photos}
        onValueChange={onChange}
        onOpenChange={(isOpen) => {
          if (!isOpen) onBlur();
        }}
        accessibilityHint={error ?? description}
      />
    </FormItem>
  );
}
