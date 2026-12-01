import { StyleSheet } from "react-native";

import { themed } from "@/shared/theme";

/**
 * The look shared by every field control (Input, FieldTrigger for Select and
 * DatePicker, ...), from the Figma "app-input" component. Compose in order:
 * box, then states (focused, invalid, disabled); text for the value.
 */
export const fieldStyles = themed((theme) => {
  const { thin, focus } = theme.sizes.border;
  // The focus ring is thicker than the border: shrink the padding by the
  // difference so the content doesn't move when the field gains focus.
  const focusPadding = theme.spacing.sm - (focus - thin);

  return StyleSheet.create({
    box: {
      minHeight: theme.sizes.control.lg,
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.xs,
      padding: theme.spacing.sm,
      borderWidth: thin,
      borderColor: theme.colors.border.default,
      borderRadius: theme.radius.sm,
      backgroundColor: theme.colors.surface.white,
    },
    multiline: {
      minHeight: theme.sizes.control.textarea,
      alignItems: "flex-start",
    },
    text: {
      ...theme.typography.variants.bodyMedium,
      fontWeight: theme.typography.fontWeight.regular,
      color: theme.colors.text.default,
    },
    placeholder: {
      color: theme.colors.text.muted,
    },
    focused: {
      padding: focusPadding,
      borderWidth: focus,
      borderColor: theme.colors.border.focus,
    },
    // After `focused`, so an error stays visible while the field is focused.
    invalid: {
      borderColor: theme.colors.border.error,
    },
    disabled: {
      backgroundColor: theme.colors.surface.default,
    },
    disabledText: {
      color: theme.colors.text.disabled,
    },
  });
});

/** Colors that can't go through a stylesheet (TextInput's placeholderTextColor). */
export const fieldColors = themed((theme) => ({
  placeholder: theme.colors.text.muted,
}));
