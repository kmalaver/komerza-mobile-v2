import { StyleSheet, View } from "react-native";

import { themed } from "@/shared/theme";

import { Button } from "./button";
import { Icon, type IconName } from "./icon";
import { Text } from "./text";

export type EmptyStateProps = {
  icon?: IconName;
  title: string;
  message?: string;
  /** e.g. "Reintentar" on a load error. */
  action?: { label: string; onPress: () => void };
};

/** Centered icon and text for an empty list, a missing item or a load error. */
export function EmptyState({ icon = "receipt_long", title, message, action }: EmptyStateProps) {
  return (
    <View style={styles.box}>
      <Icon name={icon} size="lg" color="muted" />
      <Text variant="bodyLarge" weight="semibold" align="center">
        {title}
      </Text>
      {message !== undefined && (
        <Text variant="bodyMedium" color="muted" align="center">
          {message}
        </Text>
      )}
      {action !== undefined && <Button label={action.label} variant="secondary" onPress={action.onPress} />}
    </View>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    box: {
      alignItems: "center",
      gap: theme.spacing.sm,
      paddingVertical: theme.spacing.xl,
      paddingHorizontal: theme.spacing.md,
    },
  }),
);
