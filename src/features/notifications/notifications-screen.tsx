import { LegendList } from "@legendapp/list/react-native";
import { router } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";

import { EmptyState } from "@/components/ui/empty-state";
import { IconState } from "@/components/ui/icon-state";
import { Text } from "@/components/ui/text";
import { haptics } from "@/shared/haptics";
import { useT } from "@/shared/i18n";
import { formatDateTime } from "@/shared/i18n/format";
import { themed } from "@/shared/theme";
import { useRefresh } from "@/shared/use-refresh";

import { useNotificationsRead } from "./notifications-store";
import { lookFor, routeFor } from "./notifications.logic";
import { useNotifications } from "./notifications.queries";
import type { AppNotification } from "./notifications.types";

const ROW_HEIGHT = 96;

type Row =
  | { kind: "header"; key: string; label: string }
  | { kind: "item"; key: string; item: AppNotification; unread: boolean };

/**
 * Notifications inbox (Figma "Notificaciones" `4860:20854`): unread ones as
 * cards, then earlier ones as rows. Kept on the device and refreshed from the
 * server on every focus and on pull (NOTIF-19). Tapping marks it read and opens its
 * screen when it has one (NOTIF-29, 35..39).
 */
export function NotificationsScreen() {
  const t = useT();
  const text = t.notifications;
  const inbox = useNotifications({ refetchOnMount: "always" });
  const readIds = useNotificationsRead((s) => s.readIds);
  const markRead = useNotificationsRead((s) => s.markRead);
  const { refreshing, onRefresh } = useRefresh(inbox.refetch);

  const items = inbox.data ?? [];
  const readSet = new Set(readIds);
  const unread = items.filter((item) => !readSet.has(item.id));
  const read = items.filter((item) => readSet.has(item.id));
  // Built in render so the headers follow the app language.
  const rows: Row[] = [
    ...(unread.length > 0 ? [{ kind: "header" as const, key: "unread", label: text.unread(unread.length) }] : []),
    ...unread.map((item) => ({ kind: "item" as const, key: item.id, item, unread: true })),
    ...(read.length > 0 ? [{ kind: "header" as const, key: "earlier", label: text.earlier }] : []),
    ...read.map((item) => ({ kind: "item" as const, key: item.id, item, unread: false })),
  ];

  const open = (item: AppNotification) => {
    markRead(item.id);
    const href = routeFor(item);
    if (href === null) return;
    haptics.selection();
    router.navigate(href);
  };

  return (
    <LegendList
      data={rows}
      keyExtractor={(row) => row.key}
      getItemType={(row) => row.kind}
      estimatedItemSize={ROW_HEIGHT}
      recycleItems
      refreshing={refreshing}
      onRefresh={onRefresh}
      style={styles.list}
      contentContainerStyle={styles.content}
      ListEmptyComponent={<EmptyState icon="notifications" title={text.empty} message={text.emptyMessage} />}
      renderItem={({ item: row }) =>
        row.kind === "header" ? (
          <Text variant="bodyLarge" role="heading" style={styles.header}>
            {row.label}
          </Text>
        ) : (
          <NotificationRow item={row.item} unread={row.unread} onPress={() => open(row.item)} />
        )
      }
    />
  );
}

function NotificationRow({ item, unread, onPress }: { item: AppNotification; unread: boolean; onPress: () => void }) {
  const look = lookFor(item);
  return (
    <Pressable
      onPress={onPress}
      role="button"
      accessibilityLabel={`${item.title}. ${item.body}`}
      style={({ pressed }) => [unread ? styles.card : styles.row, pressed && styles.pressed]}
    >
      <IconState icon={look.icon} tone={unread ? look.tone : "neutral"} />
      <View style={styles.text}>
        <Text variant="bodyLarge" weight="bold">
          {item.title}
        </Text>
        <Text variant="bodyMedium">{item.body}</Text>
        <Text variant="bodySmall" color="disabled">
          {formatDateTime(new Date(item.receivedAt), "short")}
        </Text>
      </View>
    </Pressable>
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
    header: {
      paddingVertical: theme.spacing.sm,
    },
    card: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: theme.spacing.md,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.surface.white,
    },
    row: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: theme.spacing.md,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
      borderBottomWidth: theme.sizes.border.thin,
      borderBottomColor: theme.colors.border.contrast,
    },
    pressed: {
      backgroundColor: theme.colors.state.press,
    },
    text: {
      flex: 1,
      gap: theme.spacing.xs,
    },
  }),
);
