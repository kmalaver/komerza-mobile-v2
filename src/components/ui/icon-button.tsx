import { Pressable, StyleSheet, View, type GestureResponderEvent } from "react-native";

import { themed, type IconColor } from "@/shared/theme";

import { Icon, type IconName } from "./icon";

export type IconButtonVariant = "white" | "gray" | "outline" | "primary" | "tertiary" | "warning";
export type IconButtonSize = "sm" | "md" | "lg";

export type IconButtonProps = {
  icon: IconName;
  /** Required: the button has no visible text. */
  accessibilityLabel: string;
  onPress?: (event: GestureResponderEvent) => void;
  /** Figma styles: white, gray, outline, light green (primary), blue (tertiary), yellow (warning). */
  variant?: IconButtonVariant;
  /** sm 24, md 32, lg 40. */
  size?: IconButtonSize;
  disabled?: boolean;
  /** Small yellow dot at the top-right, e.g. unread notifications. */
  showDot?: boolean;
};

const ICON_COLOR: Record<IconButtonVariant, IconColor> = {
  white: "default",
  gray: "default",
  outline: "default",
  primary: "contrast",
  tertiary: "inverse",
  warning: "contrast",
};

/** Round icon-only button from the Figma "icon-button" component. */
export function IconButton({
  icon,
  accessibilityLabel,
  onPress,
  variant = "white",
  size = "lg",
  disabled = false,
  showDot = false,
}: IconButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      role="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      hitSlop={size === "lg" ? undefined : HIT_SLOP}
      style={({ pressed }) => [
        styles.base,
        sizeStyles[size],
        variantStyles[variant],
        pressed && pressedStyles[variant],
        disabled && styles.disabled,
      ]}
    >
      <Icon name={icon} size={ICON_SIZE[size]} color={ICON_COLOR[variant]} />
      {showDot && <View style={styles.dot} />}
    </Pressable>
  );
}

const ICON_SIZE = { sm: "xs", md: "md", lg: "md" } as const;

const styles = themed((theme) =>
  StyleSheet.create({
    base: {
      alignItems: "center",
      justifyContent: "center",
      borderRadius: theme.radius.full,
      borderWidth: theme.sizes.border.thin,
      borderColor: theme.colors.transparent,
    },
    disabled: {
      opacity: theme.opacity.disabled,
    },
    dot: {
      position: "absolute",
      top: 0,
      right: 0,
      width: theme.sizes.dot,
      height: theme.sizes.dot,
      borderRadius: theme.radius.full,
      backgroundColor: theme.colors.brand.yellow,
    },
  }),
);

const HIT_SLOP = themed((theme) => theme.spacing.sm);

const sizeStyles = themed((theme) =>
  StyleSheet.create({
    sm: { width: theme.sizes.iconButton.sm, height: theme.sizes.iconButton.sm },
    md: { width: theme.sizes.iconButton.md, height: theme.sizes.iconButton.md },
    lg: { width: theme.sizes.iconButton.lg, height: theme.sizes.iconButton.lg },
  }),
);

const variantStyles = themed((theme) =>
  StyleSheet.create({
    white: { backgroundColor: theme.colors.surface.white },
    gray: { backgroundColor: theme.colors.surface.subtle },
    outline: { borderColor: theme.colors.border.default },
    primary: { backgroundColor: theme.colors.brand.lightGreen },
    tertiary: { backgroundColor: theme.colors.brand.blue },
    warning: { backgroundColor: theme.colors.brand.yellow },
  }),
);

const pressedStyles = themed((theme) =>
  StyleSheet.create({
    white: { backgroundColor: theme.colors.state.press },
    gray: { backgroundColor: theme.colors.state.press },
    outline: { backgroundColor: theme.colors.state.press },
    primary: { backgroundColor: theme.colors.state.brandPress },
    tertiary: { backgroundColor: theme.colors.state.bluePress },
    warning: { backgroundColor: theme.colors.state.yellowPress },
  }),
);
