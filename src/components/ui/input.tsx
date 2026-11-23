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
      placeholderTextColor={PLACEHOLDER_COLOR}
      onFocus={(event) => {
        setIsFocused(true);
        onFocus?.(event);
      }}
      onBlur={(event) => {
        setIsFocused(false);
        onBlur?.(event);
      }}
      style={[
        styles.input,
        isFocused && styles.focused,
        invalid && styles.invalid,
        isDisabled && styles.disabled,
        style,
      ]}
    />
  );
}

const PLACEHOLDER_COLOR = "#9a9a9a";

const styles = themed((theme) =>
  StyleSheet.create({
    input: {
      minHeight: 48,
      paddingHorizontal: theme.spacing.md,
      borderWidth: 1,
      borderColor: theme.color.border,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.color.surface,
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
