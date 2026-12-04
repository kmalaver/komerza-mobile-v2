import { LegendList } from "@legendapp/list/react-native";
import { useFocusEffect } from "expo-router";
import { useCallback } from "react";
import { StyleSheet, View } from "react-native";

import { EmptyState } from "@/components/ui/empty-state";
import { IconState } from "@/components/ui/icon-state";
import { Text } from "@/components/ui/text";
import { useT } from "@/shared/i18n";
import { formatDateTime } from "@/shared/i18n/format";
import { themed } from "@/shared/theme";

import { PhotoThumb } from "./queued-photos-screen";
import { useSyncIssuesSeen } from "./sync-issues-seen-store";
import { useSyncIssues } from "./sync.queries";
import type { SyncIssue } from "./sync.types";

const ROW_HEIGHT = 112;

/**
 * Changes the server refused (`sync_rejections`, kept on the device) and
 * photos that failed to upload, newest first. Opening it clears the header's
 * dot. The code and row id are there for support calls.
 */
export function SyncIssuesScreen() {
  const text = useT().sync.issues;
  const issues = useSyncIssues().data;
  const markSeen = useSyncIssuesSeen((s) => s.markSeen);

  // Syncs the seen list (device storage) with what's shown while focused.
  useFocusEffect(
    useCallback(() => {
      if (issues) markSeen(issues.map((issue) => issue.id));
    }, [issues, markSeen]),
  );

  return (
    <LegendList
      data={issues ?? []}
      keyExtractor={(issue) => issue.id}
      getItemType={(issue) => issue.kind}
      estimatedItemSize={ROW_HEIGHT}
      recycleItems
      style={styles.list}
      contentContainerStyle={styles.content}
      ListEmptyComponent={<EmptyState icon="check_circle" title={text.empty} message={text.emptyMessage} />}
      renderItem={({ item }) => <IssueRow issue={item} />}
    />
  );
}

function IssueRow({ issue }: { issue: SyncIssue }) {
  const text = useT().sync.issues;
  const date = issue.createdAt ? formatDateTime(new Date(issue.createdAt), "short") : "";

  if (issue.kind === "photo") {
    return (
      <View style={styles.row}>
        <PhotoThumb uri={issue.uri} />
        <View style={styles.text}>
          <Text variant="bodyLarge" weight="semibold">
            {text.photoFailed}
          </Text>
          <Text variant="bodySmall" color="muted">
            {date}
          </Text>
          {issue.lastError !== null && (
            <Text variant="bodySmall" color="disabled" numberOfLines={2}>
              {issue.lastError}
            </Text>
          )}
        </View>
      </View>
    );
  }

  // Built in render so it follows the app language.
  const tables: Record<string, string> = text.tables;
  const what = (issue.table && tables[issue.table]) || text.tables.other;
  return (
    <View style={styles.row}>
      <IconState icon="sync_problem" tone="error" />
      <View style={styles.text}>
        <Text variant="bodyLarge" weight="semibold">
          {text.rejected}
        </Text>
        <Text variant="bodySmall" color="muted">
          {[what, date].filter(Boolean).join(" · ")}
        </Text>
        <Text variant="bodyMedium">{issue.message || text.noMessage}</Text>
        <Text variant="bodyXSmall" color="disabled" selectable>
          {[text.code(issue.code), issue.rowId].filter(Boolean).join(" · ")}
        </Text>
      </View>
    </View>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    list: {
      flex: 1,
      backgroundColor: theme.colors.surface.default,
    },
    content: {
      flexGrow: 1,
      gap: theme.spacing.sm,
      padding: theme.spacing.md,
    },
    row: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: theme.spacing.md,
      padding: theme.spacing.md,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.surface.white,
    },
    text: {
      flex: 1,
      gap: theme.spacing.xs,
    },
  }),
);
