import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { Text } from "@/components/ui/text";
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
        <Text variant="bodyMedium">
          {label}
          {optional && <Text color="muted"> {t.common.form.optional}</Text>}
        </Text>
      )}
      {children}
      {error !== undefined ? (
        <Text variant="bodySmall" color="error" role="alert" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : (
        description !== undefined && (
          <Text variant="bodySmall" color="disabled">
            {description}
          </Text>
        )
      )}
    </View>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    // Figma "app-input": 8 between label, field and help text.
    item: {
      gap: theme.spacing.sm,
    },
  }),
);
