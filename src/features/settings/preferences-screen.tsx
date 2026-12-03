import { Host, Switch } from "@expo/ui";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";

import { Card } from "@/components/ui/card";
import { Text } from "@/components/ui/text";
import { haptics, setHapticsEnabled, useHapticsEnabled } from "@/shared/haptics";
import { useT } from "@/shared/i18n";
import { themed } from "@/shared/theme";

import { LanguageOptions } from "./language-options";

/** Device preferences: app language and haptics. Both apply right away and stay on this phone. */
export function PreferencesScreen() {
  const t = useT();
  const text = t.settings;
  const hapticsEnabled = useHapticsEnabled();
  // After the change, so it only vibrates when turned on.
  const setHaptics = (enabled: boolean) => {
    setHapticsEnabled(enabled);
    haptics.selection();
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.section}>
        <Text variant="bodyMedium" color="muted" role="heading">
          {text.language.title}
        </Text>
        <Card padding="none" style={styles.group}>
          <LanguageOptions />
        </Card>
      </View>
      <View style={styles.section}>
        <Text variant="bodyMedium" color="muted" role="heading">
          {text.haptics.title}
        </Text>
        <Card padding="none" style={styles.group}>
          {/* The whole row is the switch: the native one has no accessibility label. */}
          <Pressable
            onPress={() => setHaptics(!hapticsEnabled)}
            role="switch"
            accessibilityLabel={text.haptics.label}
            accessibilityHint={text.haptics.hint}
            accessibilityState={{ checked: hapticsEnabled }}
            style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
          >
            <View style={styles.rowText}>
              <Text variant="bodyLarge">{text.haptics.label}</Text>
              <Text variant="bodySmall" color="muted">
                {text.haptics.hint}
              </Text>
            </View>
            <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
              <Host matchContents>
                <Switch value={hapticsEnabled} onValueChange={setHaptics} />
              </Host>
            </View>
          </Pressable>
        </Card>
      </View>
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
      gap: theme.spacing.lg,
      padding: theme.spacing.md,
    },
    section: {
      gap: theme.spacing.sm,
    },
    group: {
      overflow: "hidden",
    },
    row: {
      minHeight: theme.sizes.listRow,
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.md,
      padding: theme.spacing.md,
    },
    rowPressed: {
      backgroundColor: theme.colors.state.hover,
    },
    rowText: {
      flex: 1,
      gap: theme.spacing.xs,
    },
  }),
);
