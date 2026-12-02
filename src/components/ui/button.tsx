import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  View,
  type GestureResponderEvent,
} from "react-native";

import { theme, themed, type IconColor, type TextColor } from "@/shared/theme";

import { Icon, type IconName } from "./icon";
import { Text } from "./text";

export type ButtonVariant = "primary" | "secondary" | "tertiary";

export type ButtonProps = {
  label: string;
  onPress?: (event: GestureResponderEvent) => void;
  /** primary: mint, the main action. secondary: outlined. tertiary: blue. */
  variant?: ButtonVariant;
  /** Leading icon. */
  icon?: IconName;
  /** Shows a spinner and ignores presses. */
  loading?: boolean;
  disabled?: boolean;
  /** Stretches to the parent's width (dialogs, form footers). */
  fullWidth?: boolean;
  /** Shares a row equally with the other buttons in it (card actions); drops the min width. */
  flex?: boolean;
  accessibilityHint?: string;
};

type VariantLook = { text: TextColor; icon: IconColor };

const LOOK: Record<ButtonVariant, VariantLook> = {
  primary: { text: "headings", icon: "contrast" },
  secondary: { text: "default", icon: "default" },
  tertiary: { text: "inverse", icon: "inverse" },
};

/** Pill button from the Figma "button" component. */
export function Button({
  label,
  onPress,
  variant = "primary",
  icon,
  loading = false,
  disabled = false,
  fullWidth = false,
  flex = false,
  accessibilityHint,
}: ButtonProps) {
  const isInactive = disabled || loading;
  // Disabled primary turns gray; the others fade (Figma "disabled" states).
  const isGrayedOut = disabled && variant === "primary";
  const look: VariantLook = isGrayedOut ? { text: "disabled", icon: "disabled" } : LOOK[variant];

  return (
    <Pressable
      onPress={onPress}
      disabled={isInactive}
      role="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: isInactive, busy: loading }}
      style={({ pressed }) => [
        styles.base,
        variantStyles[variant],
        pressed && pressedStyles[variant],
        fullWidth && styles.fullWidth,
        flex && styles.flex,
        isGrayedOut && styles.primaryDisabled,
        disabled && !isGrayedOut && styles.faded,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={theme.colors.text[look.text]} />
      ) : (
        <View style={styles.content}>
          {icon !== undefined && <Icon name={icon} size="md" color={look.icon} />}
          <Text variant="bodyMedium" weight="bold" color={look.text} numberOfLines={1}>
            {label}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    base: {
      height: theme.sizes.control.md,
      minWidth: theme.sizes.button.minWidth,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: theme.spacing.md,
      borderRadius: theme.radius.full,
      borderWidth: theme.sizes.border.thin,
      borderColor: theme.colors.transparent,
    },
    content: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.xs,
    },
    fullWidth: {
      alignSelf: "stretch",
    },
    flex: {
      flex: 1,
      minWidth: 0,
    },
    primaryDisabled: {
      backgroundColor: theme.colors.surface.disabled,
    },
    faded: {
      opacity: theme.opacity.disabled,
    },
  }),
);

const variantStyles = themed((theme) =>
  StyleSheet.create({
    primary: { backgroundColor: theme.colors.brand.lightGreen },
    secondary: {
      backgroundColor: theme.colors.surface.white,
      borderColor: theme.colors.border.contrast,
    },
    tertiary: { backgroundColor: theme.colors.brand.blue },
  }),
);

const pressedStyles = themed((theme) =>
  StyleSheet.create({
    primary: { backgroundColor: theme.colors.state.brandPress },
    secondary: { backgroundColor: theme.colors.state.press },
    tertiary: { backgroundColor: theme.colors.state.bluePress },
  }),
);
