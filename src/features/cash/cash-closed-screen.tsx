import { ActivityIndicator, Button, StyleSheet, Text, View } from "react-native";

import { useLock } from "@/features/lock/lock-store";
import { DownloadProgress } from "@/features/sync/download-progress";
import { ApiError } from "@/shared/api/api-error";
import { useT } from "@/shared/i18n";
import { useIsOnline } from "@/shared/network";
import { themed } from "@/shared/theme";

import { useCanAutoOpenCash, useOpenCash } from "./cash.queries";

/**
 * Unlocked, no open cash. Opens it when the unit allows it (online only),
 * otherwise asks for the office. After a successful open it blocks on the
 * download: the cash row arrives with its data in one checkpoint, and the
 * guard then moves into the app. Simple styles for now.
 */
export function CashClosedScreen() {
  const t = useT();
  const isOnline = useIsOnline();
  const lock = useLock((s) => s.lock);
  const { data: canAutoOpen } = useCanAutoOpenCash();
  const { mutate: openCash, isPending, isSuccess, error } = useOpenCash();

  if (isSuccess) {
    return (
      <DownloadProgress
        title={t.cash.opening.title}
        message={t.cash.opening.message}
      />
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{t.cash.closed.title}</Text>
      {canAutoOpen ? (
        <>
          <Text style={styles.hint}>{t.cash.closed.message}</Text>
          {isPending ? (
            <ActivityIndicator />
          ) : (
            <Button title={t.cash.closed.open} disabled={!isOnline} onPress={() => openCash()} />
          )}
          {!isOnline && <Text style={styles.hint}>{t.common.errors.requiresConnection}</Text>}
          {error && (
            <Text style={styles.error}>
              {error instanceof ApiError && error.message ? error.message : t.common.errors.generic}
            </Text>
          )}
        </>
      ) : (
        <Text style={styles.hint}>{t.cash.closed.askAdmin}</Text>
      )}
      <Button title={t.cash.closed.lock} onPress={lock} />
    </View>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    container: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      gap: theme.spacing.md,
      padding: theme.spacing.lg,
      backgroundColor: theme.color.background,
    },
    title: {
      fontSize: 22,
      fontWeight: "600",
      color: theme.color.foreground,
    },
    hint: {
      fontSize: 13,
      textAlign: "center",
      color: theme.color.muted,
    },
    error: {
      fontSize: 13,
      textAlign: "center",
      color: theme.color.danger,
    },
  }),
);
