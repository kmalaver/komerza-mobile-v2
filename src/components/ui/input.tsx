import { useState, type ComponentProps } from "react";
import { StyleSheet, TextInput, type TextInputProps } from "react-native";

import { themed } from "@/shared/theme";

export type InputProps = TextInputProps & {
  /** Draws the error state. Set by FormInput; use directly outside forms. */
  invalid?: boolean;
  /** Forwarded to the TextInput (React 19: ref is a regular prop). */
  ref?: ComponentProps<typeof TextInput>["ref"];
};

/**
 * Base text input: styling and focus/invalid/disabled states only. Knows
 * nothing about forms, so it also works for search boxes, filters, etc.
 * Inside a form use FormInput, which adds label, description and errors.
 */
export function Input({ invalid, editable, style, onFocus, onBlur, ...props }: InputProps) {
  const [isFocused, setIsFocused] = useState(false);
  const isDisabled = editable === false;

  return (
    <TextInput
      {...props}
      editable={editable}
      placeholderTextColor={fieldColors.placeholder}
      onFocus={(event) => {
        setIsFocused(true);
        onFocus?.(event);
      }}
      onBlur={(event) => {
        setIsFocused(false);
        onBlur?.(event);
      }}
      style={[
        fieldStyles.box,
        fieldStyles.text,
        isFocused && fieldStyles.focused,
        invalid && fieldStyles.invalid,
        isDisabled && fieldStyles.disabled,
        style,
      ]}
    />
  );
}

export const fieldColors = {
  placeholder: "#9a9a9a",
};

/**
 * The look shared by every field control (Input, Select trigger, ...), so
 * they line up in a form. Compose in order: box, text, then states.
 */
export const fieldStyles = themed((theme) =>
  StyleSheet.create({
    box: {
      minHeight: 48,
      paddingHorizontal: theme.spacing.md,
      borderWidth: 1,
      borderColor: theme.color.border,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.color.surface,
    },
    text: {
      fontSize: 17,
      color: theme.color.foreground,
    },
    focused: {
      borderColor: theme.color.primary,
    },
    // After `focused`, so an error stays visible while the field is focused.
    invalid: {
      borderColor: theme.color.danger,
    },
    disabled: {
      backgroundColor: theme.color.background,
      color: theme.color.muted,
    },
  }),
);
