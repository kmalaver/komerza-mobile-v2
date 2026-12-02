import { StyleSheet, View } from "react-native";

import { Text } from "@/components/ui/text";
import { themed } from "@/shared/theme";

import { HeaderActions } from "./header-actions";

export type MainPageHeaderProps = {
  /** The module's name, e.g. "Operaciones". */
  title: string;
};

/**
 * Header of a tab root (Figma "app/main-page-header"): the module's name and
 * the notifications and profile buttons, as on Home (which shows the logo
 * instead). Goes inside a `Screen`, which already pads the top safe area.
 */
export function MainPageHeader({ title }: MainPageHeaderProps) {
  return (
    <View style={styles.header}>
      <Text variant="h2" color="default" role="heading" numberOfLines={1} style={styles.title}>
        {title}
      </Text>
      <HeaderActions />
    </View>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    header: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.sm2,
      paddingTop: theme.spacing.md,
      paddingBottom: theme.spacing.sm,
    },
    title: {
      flex: 1,
    },
  }),
);
