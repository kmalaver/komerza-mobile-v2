import { themed } from "@/shared/theme";
import { useState, type ComponentProps, type ReactNode } from "react";
import { StyleSheet, TextInput, View, type TextInputProps } from "react-native";
import { fieldColors, fieldStyles } from "./field";

export type InputProps = TextInputProps & {
  /** Draws the error state. Set by FormInput; use directly outside forms. */
  invalid?: boolean;
  /** Content before the text, e.g. a 16px `Icon`. */
  leading?: ReactNode;
  /** Content after the text, e.g. an icon or an `IconButton`. */
  trailing?: ReactNode;
  /** Forwarded to the TextInput (React 19: ref is a regular prop). */
  ref?: ComponentProps<typeof TextInput>["ref"];
};

/**
 * Base text input: styling and focus/invalid/disabled states only. Knows
 * nothing about forms, so it also works for search boxes, filters, etc.
 * Inside a form use FormInput, which adds label, description and errors.
 */
export function Input({
  invalid,
  editable,
  multiline,
  leading,
  trailing,
  style,
  onFocus,
  onBlur,
  ...props
}: InputProps) {
  const [isFocused, setIsFocused] = useState(false);
  const isDisabled = editable === false;

  return (
    <View
      style={[
        fieldStyles.box,
        multiline && fieldStyles.multiline,
        isFocused && fieldStyles.focused,
        invalid && fieldStyles.invalid,
        isDisabled && fieldStyles.disabled,
      ]}
    >
      {leading}
      <TextInput
        {...props}
        editable={editable}
        multiline={multiline}
        textAlignVertical={multiline ? "top" : "center"}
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
          fieldStyles.text,
          styles.input,
          isDisabled && fieldStyles.disabledText,
          style,
        ]}
      />
      {trailing}
    </View>
  );
}

// TODO: add more horizontal padding
const styles = themed((theme) =>
  StyleSheet.create({
    // The box draws padding and border; the native input adds none of its own,
    // so the whole box height stays tappable through the text field.
    input: {
      flex: 1,
      alignSelf: "stretch",
      padding: 0,
      margin: 0,
    },
  }),
);
