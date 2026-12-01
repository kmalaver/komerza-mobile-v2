import type { ComponentProps } from "react";
import { Text as RNText, StyleSheet, type TextProps as RNTextProps } from "react-native";

import { theme, type FontWeight, type TextColor, type TextVariant } from "@/shared/theme";

export type TextProps = RNTextProps & {
  /** Size and line height from the type scale. */
  variant?: TextVariant;
  weight?: FontWeight;
  color?: TextColor;
  align?: "auto" | "left" | "center" | "right";
  ref?: ComponentProps<typeof RNText>["ref"];
};

/**
 * The only way to render text: picks size, weight and color from the theme.
 * Headings (h2, h3) default to bold and the headings color.
 */
export function Text({
  variant = "bodyMedium",
  weight,
  color,
  align,
  style,
  ...props
}: TextProps) {
  const isHeading = variant === "h2" || variant === "h3";

  return (
    <RNText
      {...props}
      style={[
        variantStyles[variant],
        weightStyles[weight ?? (isHeading ? "bold" : "regular")],
        colorStyles[color ?? (isHeading ? "headings" : "default")],
        align !== undefined && alignStyles[align],
        style,
      ]}
    />
  );
}

const variantStyles = StyleSheet.create(theme.typography.variants);

const weightStyles = StyleSheet.create(
  mapValues(theme.typography.fontWeight, (fontWeight) => ({ fontWeight })),
);

const colorStyles = StyleSheet.create(mapValues(theme.colors.text, (color) => ({ color })));

const alignStyles = StyleSheet.create({
  auto: { textAlign: "auto" },
  left: { textAlign: "left" },
  center: { textAlign: "center" },
  right: { textAlign: "right" },
});

function mapValues<K extends string, V, R>(record: Record<K, V>, fn: (value: V) => R): Record<K, R> {
  return Object.fromEntries(
    Object.entries(record).map(([key, value]) => [key, fn(value as V)]),
  ) as Record<K, R>;
}
