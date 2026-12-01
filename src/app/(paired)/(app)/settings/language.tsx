import { ScrollView, StyleSheet } from "react-native";

import { Card } from "@/components/ui/card";
import { LanguageOptions } from "@/features/settings/language-options";
import { themed } from "@/shared/theme";

/** App language: follow the phone, or one of the supported languages. Applies right away. */
export default function LanguageScreen() {
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Card padding="none" style={styles.group}>
        <LanguageOptions />
      </Card>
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
      padding: theme.spacing.md,
    },
    group: {
      overflow: "hidden",
    },
  }),
);
