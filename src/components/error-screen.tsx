import type { ErrorBoundaryProps } from "expo-router";
import { useEffect } from "react";
import { StyleSheet, View } from "react-native";

import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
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
      <Text variant="h3" color="default" align="center" role="heading">
        {t.common.crash.title}
      </Text>
      <Text variant="bodyLarge" color="muted" align="center">
        {t.common.crash.message}
      </Text>
      {__DEV__ && (
        <Text variant="bodySmall" color="error" align="center">
          {error.message}
        </Text>
      )}
      <View style={styles.action}>
        <Button label={t.common.crash.retry} onPress={retry} />
      </View>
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
      backgroundColor: theme.colors.surface.default,
    },
    action: {
      marginTop: theme.spacing.sm,
    },
  }),
);
