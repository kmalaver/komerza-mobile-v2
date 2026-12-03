import { Link } from "expo-router";
import { StyleSheet, View } from "react-native";

import { IconButton } from "@/components/ui/icon-button";
import { useT } from "@/shared/i18n";
import { themed } from "@/shared/theme";

/** Notifications and profile buttons at the end of every tab root's header. */
export function HeaderActions() {
  const { titles } = useT().nav;

  return (
    <View style={styles.actions}>
      {/* TODO: notifications screen. */}
      <IconButton icon="notifications" accessibilityLabel={titles.notifications} />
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
