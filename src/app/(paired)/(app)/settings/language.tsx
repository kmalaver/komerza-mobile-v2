import * as Haptics from "expo-haptics";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";

import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";
import {
  LANGUAGE_META,
  SUPPORTED_LANGUAGES,
  setLanguagePreference,
  useLanguagePreference,
  useT,
  type LanguagePreference,
} from "@/shared/i18n";
import { themed } from "@/shared/theme";

const OPTIONS: readonly LanguagePreference[] = ["system", ...SUPPORTED_LANGUAGES];

/** App language: follow the phone, or one of the supported languages. Applies right away. */
export default function LanguageScreen() {
  const t = useT();
  const preference = useLanguagePreference();

  const choose = (option: LanguagePreference) => {
    Haptics.selectionAsync();
    setLanguagePreference(option);
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Card padding="none" style={styles.group}>
        <View role="radiogroup">
          {OPTIONS.map((option) => {
            const isSelected = option === preference;
            // Language names stay in their own language, so anyone can find theirs.
            const label = option === "system" ? t.settings.language.system : LANGUAGE_META[option].nativeName;
            return (
              <Pressable
                key={option}
                onPress={() => choose(option)}
                role="radio"
                accessibilityState={{ selected: isSelected }}
                style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
              >
                <View style={styles.rowText}>
                  <Text variant="bodyLarge" weight={isSelected ? "semibold" : "regular"}>
                    {label}
                  </Text>
                  {option === "system" && (
                    <Text variant="bodySmall" color="muted">
                      {t.settings.language.systemHint}
                    </Text>
                  )}
                </View>
                {isSelected && <Icon name="check" size="sm" color="success" />}
              </Pressable>
            );
          })}
        </View>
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
    row: {
      minHeight: theme.sizes.listRow,
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.md,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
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
