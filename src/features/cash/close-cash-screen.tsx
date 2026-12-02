import { StyleSheet, View } from "react-native";

import { haptics } from "@/shared/haptics";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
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
 * moves to /unlock, which shows the cash-closed dialog.
 */
export function CloseCashScreen() {
  const t = useT();
  const isOnline = useIsOnline();
  const { mutate: closeCash, isPending, isSuccess, error } = useCloseCash();

  if (isSuccess) {
    return <DownloadProgress title={t.cash.closing.title} message={t.cash.closing.message} />;
  }

  let errorText: string | null = null;
  if (error instanceof PendingChangesError) errorText = t.cash.close.pendingChanges;
  else if (error instanceof ApiError && error.message) errorText = error.message;
  else if (error) errorText = t.common.errors.generic;

  return (
    <View style={styles.container}>
      <Text variant="h3" align="center">
        {t.cash.close.title}
      </Text>
      <Text color="muted" align="center">
        {t.cash.close.message}
      </Text>
      <Button
        label={t.cash.close.confirm}
        icon="point_of_sale"
        loading={isPending}
        disabled={!isOnline}
        onPress={() =>
          closeCash(undefined, {
            onSuccess: () => haptics.success(),
            // Pending uploads: the user can fix it by waiting, so a warning, not an error.
            onError: (closeError) =>
              closeError instanceof PendingChangesError ? haptics.warning() : haptics.error(),
          })
        }
        fullWidth
      />
      {!isOnline && (
        <Text color="muted" align="center">
          {t.common.errors.requiresConnection}
        </Text>
      )}
      {errorText && (
        <Text color="error" align="center">
          {errorText}
        </Text>
      )}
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
      backgroundColor: theme.colors.surface.white,
    },
  }),
);
