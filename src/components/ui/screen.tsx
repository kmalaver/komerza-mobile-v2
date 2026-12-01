import type { ReactNode } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView, type Edge } from "react-native-safe-area-context";

import { themed } from "@/shared/theme";

export type ScreenProps = {
  children: ReactNode;
  /** Wraps the content in a ScrollView. Long or unbounded lists use LegendList instead. */
  scroll?: boolean;
  /** Screen-edge padding (16) and a 16 gap between children. */
  padded?: boolean;
  /**
   * Safe-area edges to pad. Default: top and sides, for tab roots (no header;
   * the tab bar covers the bottom). Screens under a Stack header pass ["left", "right", "bottom"].
   */
  edges?: readonly Edge[];
};

const DEFAULT_EDGES: readonly Edge[] = ["top", "left", "right"];

/** Base container of every screen: app background, safe areas and standard padding. */
export function Screen({ children, scroll = false, padded = true, edges = DEFAULT_EDGES }: ScreenProps) {
  const contentStyle = [styles.content, padded && styles.padded];

  return (
    <SafeAreaView style={styles.screen} edges={edges}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={contentStyle}
          keyboardShouldPersistTaps="handled"
          contentInsetAdjustmentBehavior="never"
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.fill, contentStyle]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: theme.colors.surface.default,
    },
    fill: {
      flex: 1,
    },
    content: {
      flexGrow: 1,
    },
    padded: {
      gap: theme.spacing.md,
      padding: theme.spacing.md,
    },
  }),
);
