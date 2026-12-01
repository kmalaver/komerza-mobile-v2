import { StyleSheet, View } from "react-native";

import { IconButton } from "@/components/ui/icon-button";
import { Logo } from "@/components/ui/logo";
import { Screen } from "@/components/ui/screen";
import { Text } from "@/components/ui/text";
import { versionLabel } from "@/config/app-info";
import { useT } from "@/shared/i18n";
import { themed } from "@/shared/theme";

const LOGO_HEIGHT = 32;

/** Home. TODO: cash summary, shortcuts and movements (Figma "home"). */
export default function HomeScreen() {
  const { titles } = useT().nav;

  return (
    <Screen scroll>
      <View style={styles.header}>
        <Logo height={LOGO_HEIGHT} />
        <View style={styles.actions}>
          {/* TODO: notifications and profile screens. */}
          <IconButton icon="notifications" accessibilityLabel={titles.notifications} />
          <IconButton icon="account_circle" accessibilityLabel={titles.profile} />
        </View>
      </View>
      <Text variant="bodySmall" color="muted">
        {versionLabel}
      </Text>
    </Screen>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: theme.spacing.sm,
    },
    actions: {
      flexDirection: "row",
      gap: theme.spacing.sm,
    },
  }),
);
