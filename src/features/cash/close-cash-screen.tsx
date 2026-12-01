import { ActivityIndicator, Button, StyleSheet, Text, View } from "react-native";

import { DownloadProgress } from "@/features/sync/download-progress";
import { ApiError } from "@/shared/api/api-error";
import { useT } from "@/shared/i18n";
import { useIsOnline } from "@/shared/network";
import { themed } from "@/shared/theme";

import { useCloseCash } from "./cash.queries";
import { PendingChangesError } from "./pending-changes";

/**
 * Closes the cash (online only, nothing pending to upload). After the server
 * confirms, it waits for the cash row to leave the device; the guard then
 * moves to /cash-closed. Simple styles for now.
 */
export function CloseCashScreen() {
  const t = useT();
  const isOnline = useIsOnline();
  const { mutate: closeCash, isPending, isSuccess, error } = useCloseCash();

  if (isSuccess) {
    return (
      <DownloadProgress
        title={t.cash.closing.title}
        message={t.cash.closing.message}
      />
    );
  }

  let errorText: string | null = null;
  if (error instanceof PendingChangesError) errorText = t.cash.close.pendingChanges;
  else if (error instanceof ApiError && error.message) errorText = error.message;
  else if (error) errorText = t.common.errors.generic;

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{t.cash.close.title}</Text>
      <Text style={styles.hint}>{t.cash.close.message}</Text>
      {isPending ? (
        <ActivityIndicator />
      ) : (
        <Button title={t.cash.close.confirm} disabled={!isOnline} onPress={() => closeCash()} />
      )}
      {!isOnline && <Text style={styles.hint}>{t.common.errors.requiresConnection}</Text>}
      {errorText && <Text style={styles.error}>{errorText}</Text>}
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
