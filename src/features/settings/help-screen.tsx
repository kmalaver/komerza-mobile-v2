import * as WebBrowser from "expo-web-browser";
import { ScrollView, StyleSheet } from "react-native";

import { CardMenu } from "@/components/ui/card-menu";
import { CONTACT_URL } from "@/config/app-info";
import { withLockSuspended } from "@/features/lock/lock-store";
import { useT } from "@/shared/i18n";
import { themed } from "@/shared/theme";

/**
 * Ayuda (Figma "Configuración" → Ayuda): contact. Figma's "Preguntas
 * frecuentes" has no content yet (the legacy FAQ was a title only), so it's left out.
 */
export function HelpScreen() {
  const text = useT().settings.help;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <CardMenu
        icon="call"
        label={text.contact}
        onPress={() => withLockSuspended(() => WebBrowser.openBrowserAsync(CONTACT_URL))}
      />
    </ScrollView>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: theme.colors.surface.default,
    },
    content: {
      gap: theme.spacing.sm,
      padding: theme.spacing.md,
    },
  }),
);
