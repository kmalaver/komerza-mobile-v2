import type { ReactNode } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";

import { themed } from "@/shared/theme";

import { Text } from "./text";

export type DataTextProps = {
  label: string;
  /** Plain value; pass `children` instead for tags, photos, etc. */
  value?: string;
  children?: ReactNode;
  /** Layout only (flex, width). */
  style?: StyleProp<ViewStyle>;
};

/** A label over its value in detail views (Figma "data-text"). */
export function DataText({ label, value, children, style }: DataTextProps) {
  return (
    <View style={[styles.item, style]}>
      <Text variant="bodyMedium" color="muted">
        {label}
      </Text>
      {value !== undefined && (
        <Text variant="bodyLarge" weight="semibold">
          {value}
        </Text>
      )}
      {children}
    </View>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    item: {
      gap: theme.spacing.xs,
    },
  }),
);
