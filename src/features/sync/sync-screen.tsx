import { Link } from "expo-router";
import { ScrollView, StyleSheet, View } from "react-native";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CardMenu } from "@/components/ui/card-menu";
import { DataRow } from "@/components/ui/data-row";
import type { IconName } from "@/components/ui/icon";
import { IconState, type IconStateTone } from "@/components/ui/icon-state";
import { Text } from "@/components/ui/text";
import { showToast } from "@/components/ui/toast";
import { haptics } from "@/shared/haptics";
import { useT } from "@/shared/i18n";
import { formatDateTime, formatFileSize, formatNumber } from "@/shared/i18n/format";
import { useIsOnline } from "@/shared/network";
import { themed } from "@/shared/theme";

import { useQueuedPhotos, useSyncIssues, useSyncNow, useSyncPending, useSyncStorage } from "./sync.queries";
import { useSyncStatus } from "./use-sync-status";

/**
 * Sincronización (Más, and the header's sync button): how the device stands
 * with the server, "Sincronizar ahora", the space it takes, and links to the
 * queued photos and the errors. No Figma frame; see DESIGN_GAPS.
 */
export function SyncScreen() {
  const t = useT();
  const text = t.sync;
  // Re-renders on every sync tick; fine, it's only mounted here.
  const status = useSyncStatus();
  const isOnline = useIsOnline();
  const pending = useSyncPending().data;
  const storage = useSyncStorage().data;
  const photos = useQueuedPhotos().data ?? [];
  const issues = useSyncIssues().data ?? [];
  const syncNow = useSyncNow();

  const flow = status.dataFlowStatus;
  // Only "Sincronizar ahora" (which waits until the sync settles): PowerSync's
  // own uploading/downloading flags flip for a split second on every write.
  const syncing = syncNow.isPending;
  const hasPending = (pending?.changes ?? 0) + (pending?.photos ?? 0) > 0;

  let look: { icon: IconName; tone: IconStateTone; message: string };
  if (!isOnline) look = { icon: "cloud_off", tone: "neutral", message: text.status.offline };
  else if (syncing) look = { icon: "sync", tone: "info", message: text.status.syncing };
  else if (flow.uploadError || flow.downloadError) look = { icon: "sync_problem", tone: "error", message: text.status.error };
  else if (hasPending) look = { icon: "cloud_upload", tone: "warning", message: text.status.pending };
  else look = { icon: "cloud_done", tone: "success", message: text.status.synced };

  const onSyncNow = () =>
    syncNow.mutate(undefined, {
      onSuccess: () => {
        haptics.success();
        showToast(text.syncDone);
      },
      onError: () => {
        haptics.error();
        showToast(text.syncFailed);
      },
    });

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Card style={styles.card}>
        <View style={styles.status}>
          <IconState icon={look.icon} tone={look.tone} />
          <Text variant="bodyLarge" weight="semibold" numberOfLines={STATUS_LINES} style={styles.statusText}>
            {look.message}
          </Text>
        </View>
        <DataRow
          label={text.lastSynced}
          value={status.lastSyncedAt ? formatDateTime(status.lastSyncedAt, "short") : text.never}
        />
        <DataRow label={text.pendingChanges} value={formatNumber(pending?.changes ?? 0)} />
        <DataRow label={text.pendingPhotos} value={formatNumber(pending?.photos ?? 0)} />
        <Button
          label={text.syncNow}
          icon="sync"
          onPress={onSyncNow}
          loading={syncNow.isPending}
          disabled={!isOnline || syncing}
          fullWidth
        />
        {!isOnline && <Text color="muted">{t.common.errors.requiresConnection}</Text>}
      </Card>

      <View style={styles.section}>
        <Text variant="bodyMedium" color="muted" role="heading">
          {text.storage.title}
        </Text>
        <Card style={styles.card}>
          <DataRow label={text.storage.database} value={storage ? formatFileSize(storage.database) : "-"} />
          <DataRow label={text.storage.photos} value={storage ? formatFileSize(storage.photos) : "-"} />
          <DataRow
            label={text.storage.pendingChanges}
            value={storage ? formatFileSize(storage.pendingChanges) : "-"}
          />
        </Card>
      </View>

      <View style={styles.section}>
        <Link href="/settings/sync/photos" asChild>
          <CardMenu icon="photo_library" label={text.photosMenu(photos.length)} />
        </Link>
        <Link href="/settings/sync/issues" asChild>
          <CardMenu icon="warning" label={text.issuesMenu(issues.length)} />
        </Link>
      </View>
    </ScrollView>
  );
}

/** The longest status message takes two lines; every status keeps that height so the card doesn't jump. */
const STATUS_LINES = 2;

const styles = themed((theme) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: theme.colors.surface.default,
    },
    content: {
      gap: theme.spacing.lg,
      padding: theme.spacing.md,
    },
    card: {
      gap: theme.spacing.md,
    },
    status: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.md,
    },
    statusText: {
      flex: 1,
      minHeight: theme.typography.variants.bodyLarge.lineHeight * STATUS_LINES,
      textAlignVertical: "center",
    },
    section: {
      gap: theme.spacing.sm,
    },
  }),
);
