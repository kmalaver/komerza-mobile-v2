import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { Text } from "@/components/ui/text";
import { themed } from "@/shared/theme";

/** Temporary body for scaffolded routes. Delete once real screens exist. */
export function PlaceholderScreen({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <View style={styles.container}>
      <Text variant="h3">{title}</Text>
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
      backgroundColor: theme.colors.surface.default,
    },
  }),
);
