import { Link } from "expo-router";
import { StyleSheet, View } from "react-native";

import { IconButton } from "@/components/ui/icon-button";
import { useUnreadCount } from "@/features/notifications/notifications.queries";
import { useT } from "@/shared/i18n";
import { themed } from "@/shared/theme";

/** Notifications and profile buttons at the end of every tab root's header. */
export function HeaderActions() {
  const { titles } = useT().nav;
  // NOTIF-31: dot while anything is unread.
  const unread = useUnreadCount();

  return (
    <View style={styles.actions}>
      <Link href="/notifications" asChild>
        <IconButton icon="notifications" accessibilityLabel={titles.notifications} showDot={unread > 0} />
      </Link>
      <Link href="/settings/profile" asChild>
        <IconButton icon="account_circle" accessibilityLabel={titles.profile} />
      </Link>
    </View>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    actions: {
      flexDirection: "row",
      gap: theme.spacing.sm,
    },
  }),
);
