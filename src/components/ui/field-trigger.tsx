import { SymbolView, type SymbolViewProps } from "expo-symbols";
import type { ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { theme, themed } from "@/shared/theme";

import { fieldColors, fieldStyles } from "./input";

/**
 * Same shape as a TextInput's `focus()`, so React Hook Form can focus a
 * picker (Select, DatePicker) like any input.
 */
export type FieldHandle = {
  /** Opens the picker (nothing while disabled). */
  focus: () => void;
};

export type FieldTriggerProps = {
  onPress: () => void;
  /** The current value as text; also announced by screen readers. */
  valueText?: string;
  /** Custom content for the current value, shown instead of `valueText`. */
  children?: ReactNode;
  placeholder: string;
  icon: SymbolViewProps["name"];
  loading?: boolean;
  /** Draws the focused state while the picker is open. */
  isOpen?: boolean;
  invalid?: boolean;
  disabled?: boolean;
  /** Shows a clear button while there's a value. */
  onClear?: () => void;
  clearLabel?: string;
  role?: "combobox" | "button";
  accessibilityLabel?: string;
  accessibilityHint?: string;
};

/**
 * Field-styled box that opens a picker: shows the value (or the placeholder)
 * and a trailing icon. Shared by Select, DatePicker, ... so every picker
 * looks like an Input in a form.
 */
export function FieldTrigger({
  onPress,
  valueText,
  children,
  placeholder,
  icon,
  loading = false,
  isOpen = false,
  invalid = false,
  disabled = false,
  onClear,
  clearLabel = "Clear",
  role = "combobox",
  accessibilityLabel,
  accessibilityHint,
}: FieldTriggerProps) {
  const hasValue = children != null || valueText !== undefined;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      role={role}
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityValue={{ text: valueText ?? placeholder }}
      accessibilityState={{ expanded: isOpen, disabled }}
      style={[
        fieldStyles.box,
        styles.trigger,
        isOpen && fieldStyles.focused,
        invalid && fieldStyles.invalid,
        disabled && fieldStyles.disabled,
      ]}
    >
      <View style={styles.value}>
        {!hasValue ? (
          <Text numberOfLines={1} style={[fieldStyles.text, styles.placeholder]}>
            {placeholder}
          </Text>
        ) : children != null ? (
          children
        ) : (
          <Text
            numberOfLines={1}
            style={[fieldStyles.text, disabled && styles.disabledText]}
          >
            {valueText}
          </Text>
        )}
      </View>
      {onClear !== undefined && hasValue && !disabled && (
        <Pressable
          onPress={onClear}
          hitSlop={12}
          role="button"
          accessibilityLabel={clearLabel}
        >
          <SymbolView
            name={{ ios: "xmark.circle.fill", android: "cancel" }}
            size={18}
            tintColor={theme.color.muted}
          />
        </Pressable>
      )}
      {loading ? (
        <ActivityIndicator size="small" color={theme.color.muted} />
      ) : (
        <SymbolView name={icon} size={16} tintColor={theme.color.muted} />
      )}
    </Pressable>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    trigger: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    value: {
      flex: 1,
    },
    placeholder: {
      color: fieldColors.placeholder,
    },
    disabledText: {
      color: theme.color.muted,
    },
  }),
);
