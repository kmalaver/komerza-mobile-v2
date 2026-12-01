import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";

import { theme, themed, type IconSize } from "@/shared/theme";

import { fieldStyles } from "./field";
import { Icon, type IconName } from "./icon";
import { Text } from "./text";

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
  icon: IconName;
  /** Figma: 24 for the select chevron, 16 for other trailing icons. */
  iconSize?: IconSize;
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
  iconSize = "md",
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
        isOpen && fieldStyles.focused,
        invalid && fieldStyles.invalid,
        disabled && fieldStyles.disabled,
      ]}
    >
      <View style={styles.value}>
        {!hasValue ? (
          <Text numberOfLines={1} style={[fieldStyles.text, fieldStyles.placeholder]}>
            {placeholder}
          </Text>
        ) : children != null ? (
          children
        ) : (
          <Text numberOfLines={1} style={[fieldStyles.text, disabled && fieldStyles.disabledText]}>
            {valueText}
          </Text>
        )}
      </View>
      {onClear !== undefined && hasValue && !disabled && (
        <Pressable
          onPress={onClear}
          hitSlop={theme.sizes.hitSlop}
          role="button"
          accessibilityLabel={clearLabel}
        >
          <Icon name="close" size="xs" color="muted" />
        </Pressable>
      )}
      {loading ? (
        <ActivityIndicator size="small" color={theme.colors.icon.muted} />
      ) : (
        <Icon name={icon} size={iconSize} color={disabled ? "disabled" : "contrast"} />
      )}
    </Pressable>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    value: {
      flex: 1,
    },
  }),
);
