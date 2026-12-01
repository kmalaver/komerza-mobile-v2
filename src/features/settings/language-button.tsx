import { useState } from "react";
import { Pressable, StyleSheet } from "react-native";

import { Icon } from "@/components/ui/icon";
import { Sheet, dismissKeyboard } from "@/components/ui/sheet";
import { Text } from "@/components/ui/text";
import { LANGUAGE_META, useLanguage, useT } from "@/shared/i18n";
import { themed } from "@/shared/theme";

import { LanguageOptions } from "./language-options";

/**
 * Current language as a small outlined pill; opens the options in a sheet
 * and closes after a choice. For screens without the More tab (pairing).
 */
export function LanguageButton() {
  const t = useT();
  const language = useLanguage();
  const [isOpen, setIsOpen] = useState(false);

  const open = async () => {
    await dismissKeyboard();
    setIsOpen(true);
  };

  return (
    <>
      <Pressable
        onPress={open}
        role="button"
        accessibilityLabel={`${t.settings.language.title}: ${LANGUAGE_META[language].nativeName}`}
        style={({ pressed }) => [styles.pill, pressed && styles.pressed]}
      >
        <Text weight="semibold">{LANGUAGE_META[language].nativeName}</Text>
        <Icon name="keyboard_arrow_down" size="xs" color="default" />
      </Pressable>
      <Sheet isPresented={isOpen} onDismiss={() => setIsOpen(false)} title={t.settings.language.title}>
        <LanguageOptions onSelect={() => setIsOpen(false)} />
      </Sheet>
    </>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    pill: {
      height: theme.sizes.control.sm,
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.xs,
      paddingHorizontal: theme.spacing.sm2,
      borderWidth: theme.sizes.border.thin,
      borderColor: theme.colors.border.contrast,
      borderRadius: theme.radius.full,
    },
    pressed: {
      backgroundColor: theme.colors.state.hover,
    },
  }),
);
