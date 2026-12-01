import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

import { useT } from "@/shared/i18n";
import { formatNumber } from "@/shared/i18n/format";
import { useIsOnline } from "@/shared/network";
import { themed } from "@/shared/theme";

import { getDownloadState } from "./download-state";
import { useSyncStatus } from "./use-sync-status";

type Props = {
  /** Defaults to the first-sync texts. */
  title?: string;
  message?: string;
};

/**
 * A download the user must wait for: progress bar, percentage, and why it
 * isn't moving (offline, connecting, retrying). Simple styles for now.
 *
 * Subscribes to the full sync status itself, so it re-renders on every
 * progress tick only while it's mounted; parents don't.
 */
export function DownloadProgress({ title, message }: Props) {
  const t = useT();
  const state = getDownloadState(useSyncStatus());
  const isOnline = useIsOnline();
  const percent = state.fraction === null ? null : Math.round(state.fraction * 100);

  let status = message ?? t.sync.downloading;
  if (!isOnline) status = t.sync.offline;
  else if (state.error) status = t.sync.error;
  else if (!state.connected) status = t.sync.connecting;

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{title ?? t.sync.title}</Text>
      <ActivityIndicator size="large" />
      <View
        style={styles.track}
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: 100, now: percent ?? 0 }}
      >
        <View style={[styles.fill, { width: `${percent ?? 0}%` }]} />
      </View>
      {percent !== null && <Text style={styles.percent}>{t.sync.progress(`${formatNumber(percent, 0)}%`)}</Text>}
      <Text style={styles.message}>{status}</Text>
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
      fontSize: 20,
      fontWeight: "600",
      color: theme.color.foreground,
    },
    track: {
      alignSelf: "stretch",
      height: 8,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.color.border,
      overflow: "hidden",
    },
    fill: {
      height: "100%",
      backgroundColor: theme.color.primary,
    },
    percent: {
      fontSize: 15,
      fontWeight: "600",
      color: theme.color.foreground,
    },
    message: {
      fontSize: 13,
      textAlign: "center",
      color: theme.color.muted,
    },
  }),
);
