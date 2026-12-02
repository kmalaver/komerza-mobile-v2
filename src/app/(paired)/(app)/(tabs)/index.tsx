import { StyleSheet, View } from "react-native";

import { HeaderActions } from "@/components/navigation";
import { Logo } from "@/components/ui/logo";
import { Screen } from "@/components/ui/screen";
import { Text } from "@/components/ui/text";
import { versionLabel } from "@/config/app-info";
import { themed } from "@/shared/theme";

const LOGO_HEIGHT = 32;

/** Home. TODO: cash summary, shortcuts and movements (Figma "home"). */
export default function HomeScreen() {
  return (
    <Screen scroll>
      <View style={styles.header}>
        <Logo height={LOGO_HEIGHT} />
        <HeaderActions />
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
  }),
);
