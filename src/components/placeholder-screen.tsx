import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";

import { themed } from "@/shared/theme";

/** Temporary body for scaffolded routes. Delete once real screens exist. */
export function PlaceholderScreen({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>{title}</Text>
      {children}
    </View>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    container: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      gap: theme.spacing.md,
      padding: theme.spacing.md,
      backgroundColor: theme.color.background,
    },
    title: {
      fontSize: 20,
      fontWeight: "600",
      color: theme.color.foreground,
    },
  }),
);
