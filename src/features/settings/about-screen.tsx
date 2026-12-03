import { ScrollView, StyleSheet } from "react-native";

import { Card } from "@/components/ui/card";
import { DataText } from "@/components/ui/data-text";
import { versionLabel } from "@/config/app-info";
import { DevicePin } from "@/features/pairing/device-pin";
import { useUnit } from "@/features/unit/unit.queries";
import { useT } from "@/shared/i18n";
import { themed } from "@/shared/theme";

/**
 * Acerca de: the installed version, the unit and the device PIN, for support
 * calls. Legacy also showed fixed Android versions and placeholder contacts;
 * only real data is kept.
 */
export function AboutScreen() {
  const text = useT().settings.about;
  const unit = useUnit().data;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Card style={styles.card}>
        <DataText label={text.version} value={versionLabel} />
        <DataText label={text.unit} value={unit?.unitNumber || "-"} />
      </Card>
      <DevicePin size="md" />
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
      gap: theme.spacing.md,
      padding: theme.spacing.md,
    },
    card: {
      gap: theme.spacing.md,
    },
  }),
);
