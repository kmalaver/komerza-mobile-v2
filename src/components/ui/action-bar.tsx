import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { theme, themed } from "@/shared/theme";

import { Text } from "./text";

export type ActionBarProps = {
  /** inverse: dark green (forms); light: white (detail views). */
  tone?: "inverse" | "light";
  children: ReactNode;
};

/**
 * Bar pinned under the content with the screen's actions (Figma
 * "app-stepper" bottom bar). Pads the bottom safe area itself; put it after
 * the scroll view, outside it.
 */
export function ActionBar({ tone = "inverse", children }: ActionBarProps) {
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        styles.bar,
        tone === "inverse" ? styles.inverse : styles.light,
        { paddingBottom: theme.spacing.lg + insets.bottom },
      ]}
    >
      {children}
    </View>
  );
}

export type ActionBarSummaryProps = { label: string; value: string; tone?: ActionBarProps["tone"] };

/** "Label ... value" row at the top of the bar, e.g. the total being saved. */
export function ActionBarSummary({ label, value, tone = "inverse" }: ActionBarSummaryProps) {
  const color = tone === "inverse" ? "inverse" : "default";
  return (
    <View style={styles.summary} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text variant="bodyMedium" color={color} style={styles.summaryLabel}>
        {label}
      </Text>
      <Text variant="bodyLarge" weight="bold" color={color}>
        {value}
      </Text>
    </View>
  );
}

/** Figma "small-progress-bar" height. */
const STEP_BAR_HEIGHT = 4;

export type ActionBarStepsProps = { label: string; step: number; total: number };

/** "Paso 1 de 2" with one bar per step, the done ones in mint (wizards, Figma "app-stepepr"). */
export function ActionBarSteps({ label, step, total }: ActionBarStepsProps) {
  return (
    <View
      style={styles.steps}
      role="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 1, max: total, now: step }}
    >
      <Text variant="bodySmall" weight="semibold" color="inverse">
        {label}
      </Text>
      <View style={styles.stepBars}>
        {Array.from({ length: total }, (_, index) => (
          <View key={index} style={[styles.stepBar, index < step && styles.stepBarDone]} />
        ))}
      </View>
    </View>
  );
}

export type ActionBarLinkProps = { label: string; onPress: () => void; tone?: ActionBarProps["tone"]; disabled?: boolean };

/** Underlined text action at the bottom of the bar ("Cancelar", "Volver"). */
export function ActionBarLink({ label, onPress, tone = "inverse", disabled = false }: ActionBarLinkProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      role="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      hitSlop={theme.sizes.hitSlop}
      style={({ pressed }) => [styles.link, (pressed || disabled) && styles.linkPressed]}
    >
      <Text variant="bodyLarge" weight="bold" color={tone === "inverse" ? "inverse" : "default"} style={styles.underline}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    bar: {
      gap: theme.spacing.md,
      paddingTop: theme.spacing.md,
      paddingHorizontal: theme.spacing.md,
      borderTopLeftRadius: theme.radius.md,
      borderTopRightRadius: theme.radius.md,
    },
    inverse: {
      backgroundColor: theme.colors.surface.inverse,
    },
    light: {
      backgroundColor: theme.colors.surface.white,
      boxShadow: theme.shadows.elevation1,
    },
    summary: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    summaryLabel: {
      flex: 1,
    },
    steps: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.md,
    },
    stepBars: {
      flex: 1,
      flexDirection: "row",
      gap: theme.spacing.sm,
    },
    stepBar: {
      flex: 1,
      height: STEP_BAR_HEIGHT,
      borderRadius: theme.radius.full,
      backgroundColor: theme.colors.surface.subtle,
    },
    stepBarDone: {
      backgroundColor: theme.colors.brand.lightGreen,
    },
    link: {
      alignSelf: "center",
      paddingTop: theme.spacing.sm,
    },
    linkPressed: {
      opacity: theme.opacity.disabled,
    },
    underline: {
      textDecorationLine: "underline",
    },
  }),
);
