import { router } from "expo-router";
import { useFormState, type Control, type FieldValues } from "react-hook-form";
import { ActivityIndicator, StyleSheet, View } from "react-native";

import { ActionBar, ActionBarLink, Button, EmptyState } from "@/components/ui";
import { useT } from "@/shared/i18n";
import { theme, themed } from "@/shared/theme";

/** Save and cancel under an edit form; only this re-renders while saving. */
export function SaveBar<T extends FieldValues>({
  control,
  label,
  onSave,
}: {
  control: Control<T, any, any>;
  label: string;
  onSave: () => void;
}) {
  const t = useT();
  const { isSubmitting } = useFormState({ control });
  return (
    <ActionBar>
      <Button label={label} fullWidth loading={isSubmitting} onPress={onSave} />
      <ActionBarLink label={t.customers.form.cancel} disabled={isSubmitting} onPress={() => router.back()} />
    </ActionBar>
  );
}

export function FormLoading() {
  return (
    <View style={styles.center}>
      <ActivityIndicator color={theme.colors.icon.muted} />
    </View>
  );
}

/** A form that can't open (missing item, no permission, load error), with a way back. */
export function FormMessage({
  title,
  message,
  icon,
  action,
}: {
  title: string;
  message?: string;
  icon?: "warning" | "lock";
  action?: { label: string; onPress: () => void };
}) {
  const t = useT();
  return (
    <View style={styles.center}>
      <EmptyState
        icon={icon}
        title={title}
        message={message}
        action={action ?? { label: t.customers.detail.back, onPress: () => router.back() }}
      />
    </View>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    center: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      padding: theme.spacing.md,
      backgroundColor: theme.colors.surface.default,
    },
  }),
);
