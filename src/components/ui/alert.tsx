import { StyleSheet, View } from "react-native";

import { themed } from "@/shared/theme";

import { Icon } from "./icon";
import { Text } from "./text";

export type AlertTone = "warning" | "error";

export type AlertProps = {
  tone?: AlertTone;
  title?: string;
  /** One bullet each; a single line shows without a bullet. */
  lines: string[];
};

/** Notice inside a screen: why something can't be done, or what to watch for. Not a toast, it stays. */
export function Alert({ tone = "warning", title, lines }: AlertProps) {
  return (
    <View style={[styles.box, tone === "warning" ? styles.warning : styles.error]} role="alert">
      <Icon name="warning" size="sm" color={tone} />
      <View style={styles.text}>
        {title !== undefined && (
          <Text variant="bodyMedium" weight="semibold">
            {title}
          </Text>
        )}
        {lines.map((line) => (
          <Text key={line} variant="bodySmall">
            {lines.length > 1 ? `• ${line}` : line}
          </Text>
        ))}
      </View>
    </View>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    box: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: theme.spacing.sm,
      padding: theme.spacing.sm2,
      borderRadius: theme.radius.sm,
      borderWidth: theme.sizes.border.thin,
    },
    warning: {
      borderColor: theme.colors.border.warning,
      backgroundColor: theme.colors.state.warningSubtle,
    },
    error: {
      borderColor: theme.colors.border.error,
      backgroundColor: theme.colors.state.errorSubtle,
    },
    text: {
      flex: 1,
      gap: theme.spacing.xs,
    },
  }),
);
