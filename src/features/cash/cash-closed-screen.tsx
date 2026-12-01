import { StyleSheet, View } from "react-native";

import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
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
 * guard then moves into the app.
 */
export function CashClosedScreen() {
  const t = useT();
  const isOnline = useIsOnline();
  const lock = useLock((s) => s.lock);
  const { data: canAutoOpen } = useCanAutoOpenCash();
  const { mutate: openCash, isPending, isSuccess, error } = useOpenCash();

  if (isSuccess) {
    return <DownloadProgress title={t.cash.opening.title} message={t.cash.opening.message} />;
  }

  return (
    <View style={styles.container}>
      <Text variant="h3" align="center">
        {t.cash.closed.title}
      </Text>
      {canAutoOpen ? (
        <>
          <Text color="muted" align="center">
            {t.cash.closed.message}
          </Text>
          <Button
            label={t.cash.closed.open}
            icon="point_of_sale"
            loading={isPending}
            disabled={!isOnline}
            onPress={() => openCash()}
          />
          {!isOnline && (
            <Text color="muted" align="center">
              {t.common.errors.requiresConnection}
            </Text>
          )}
          {error && (
            <Text color="error" align="center">
              {error instanceof ApiError && error.message ? error.message : t.common.errors.generic}
            </Text>
          )}
        </>
      ) : (
        <Text color="muted" align="center">
          {t.cash.closed.askAdmin}
        </Text>
      )}
      <Button label={t.cash.closed.lock} icon="lock" variant="secondary" onPress={lock} />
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
      backgroundColor: theme.colors.surface.default,
    },
  }),
);
