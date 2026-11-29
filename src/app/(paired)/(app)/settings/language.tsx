import * as Haptics from "expo-haptics";
import { SymbolView } from "expo-symbols";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import {
  LANGUAGE_META,
  SUPPORTED_LANGUAGES,
  setLanguagePreference,
  useLanguagePreference,
  useT,
  type LanguagePreference,
} from "@/shared/i18n";
import { theme, themed } from "@/shared/theme";

const OPTIONS: readonly LanguagePreference[] = ["system", ...SUPPORTED_LANGUAGES];

/** App language: follow the phone, or one of the supported languages. Applies right away. */
export default function LanguageScreen() {
  const t = useT();
  const preference = useLanguagePreference();

  const choose = (option: LanguagePreference) => {
    Haptics.selectionAsync();
    setLanguagePreference(option).catch((error) =>
      console.warn("Couldn't save the language preference", error),
    );
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      contentInsetAdjustmentBehavior="automatic"
    >
      <View style={styles.group} role="radiogroup">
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
                <Text style={styles.label}>{label}</Text>
                {option === "system" && (
                  <Text style={styles.hint}>{t.settings.language.systemHint}</Text>
                )}
              </View>
              {isSelected && (
                <SymbolView
                  name={{ ios: "checkmark", android: "check" }}
                  size={18}
                  tintColor={theme.color.primary}
                />
              )}
            </Pressable>
          );
        })}
      </View>
    </ScrollView>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: theme.color.background,
    },
    content: {
      padding: theme.spacing.md,
    },
    group: {
      borderRadius: theme.radius.lg,
      backgroundColor: theme.color.surface,
      overflow: "hidden",
    },
    row: {
      minHeight: 52,
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.md,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
    },
    rowPressed: {
      backgroundColor: theme.color.background,
    },
    rowText: {
      flex: 1,
      gap: 2,
    },
    label: {
      fontSize: 17,
      color: theme.color.foreground,
    },
    hint: {
      fontSize: 13,
      color: theme.color.muted,
    },
  }),
);
