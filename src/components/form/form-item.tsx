import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";

import { useT } from "@/shared/i18n";
import { themed } from "@/shared/theme";

export type FormItemProps = {
  label?: string;
  /** Help text under the control, e.g. the expected format. Hidden while there's an error. */
  description?: string;
  /** First validation error, if any. */
  error?: string;
  optional?: boolean;
  children: ReactNode;
};

/**
 * Layout shared by every form control: label, the control, then the error or
 * description. Form components (FormInput, ...) wrap their base control in it.
 */
export function FormItem({ label, description, error, optional, children }: FormItemProps) {
  const t = useT();

  return (
    <View style={styles.item}>
      {label !== undefined && (
        <Text style={styles.label}>
          {label}
          {optional && <Text style={styles.optional}> {t.common.form.optional}</Text>}
        </Text>
      )}
      {children}
      {error !== undefined ? (
        <Text style={styles.error} role="alert" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : (
        description !== undefined && <Text style={styles.description}>{description}</Text>
      )}
    </View>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    item: {
      gap: theme.spacing.xs,
    },
    label: {
      fontSize: 15,
      fontWeight: "500",
      color: theme.color.foreground,
    },
    optional: {
      fontWeight: "400",
      color: theme.color.muted,
    },
    description: {
      fontSize: 13,
      color: theme.color.muted,
    },
    error: {
      fontSize: 13,
      color: theme.color.danger,
    },
  }),
);
