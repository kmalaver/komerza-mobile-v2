import type { ErrorBoundaryProps } from "expo-router";
import { useEffect } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { useT } from "@/shared/i18n";
import { themed } from "@/shared/theme";

/**
 * Shown instead of a route that threw while rendering, so a crash is a retry
 * button rather than a white screen. Export it as `ErrorBoundary` from a
 * route or layout file; the root layout's covers the whole app.
 *
 * It renders outside that layout's providers, so it uses only plain views and
 * module-level stores (i18n, theme).
 */
export function ErrorScreen({ error, retry }: ErrorBoundaryProps) {
  const t = useT();

  useEffect(() => {
    // TODO: report to crash reporting once it's set up.
    console.error(error);
  }, [error]);

  return (
    <View style={styles.container} role="alert">
      <Text style={styles.title} role="heading">
        {t.common.crash.title}
      </Text>
      <Text style={styles.message}>{t.common.crash.message}</Text>
      {__DEV__ && <Text style={styles.detail}>{error.message}</Text>}
      <Pressable
        onPress={retry}
        role="button"
        style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}
      >
        <Text style={styles.buttonText}>{t.common.crash.retry}</Text>
      </Pressable>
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
      padding: theme.spacing.lg,
      backgroundColor: theme.color.background,
    },
    title: {
      fontSize: 20,
      fontWeight: "600",
      textAlign: "center",
      color: theme.color.foreground,
    },
    message: {
      fontSize: 15,
      textAlign: "center",
      color: theme.color.muted,
    },
    detail: {
      fontSize: 13,
      textAlign: "center",
      color: theme.color.danger,
    },
    button: {
      marginTop: theme.spacing.sm,
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.sm,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.color.primary,
    },
    buttonPressed: {
      opacity: 0.8,
    },
    buttonText: {
      fontSize: 17,
      fontWeight: "600",
      color: theme.color.surface,
    },
  }),
);
