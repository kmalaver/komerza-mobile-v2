import { useEffect, useRef, type ReactNode } from "react";
import { useFormState, type Control, type FieldValues } from "react-hook-form";
import { AccessibilityInfo, StyleSheet, Text, View } from "react-native";
import {
  KeyboardAwareScrollView,
  type KeyboardAwareScrollViewRef,
} from "react-native-keyboard-controller";

import { useT } from "@/shared/i18n";
import { themed } from "@/shared/theme";

/** Space kept between the focused input and the keyboard (includes the toolbar). */
const KEYBOARD_BOTTOM_OFFSET = 64;

type FormScreenProps<TFieldValues extends FieldValues> = {
  control: Control<TFieldValues, any, any>;
  /** First line of the save-error banner, e.g. "Couldn't save the loan." Defaults to a generic one. */
  errorTitle?: string;
  children: ReactNode;
};

/**
 * Scrollable body of a form screen: keeps the focused field above the
 * keyboard, adds prev/next/done above it (number pads have no return key),
 * and shows the save error (`root.server`) at the top.
 */
export function FormScreen<TFieldValues extends FieldValues>({
  control,
  errorTitle: errorTitleProp,
  children,
}: FormScreenProps<TFieldValues>) {
  const t = useT();
  const errorTitle = errorTitleProp ?? t.common.form.saveFailed;
  const scrollRef = useRef<KeyboardAwareScrollViewRef>(null);
  const serverError = useFormState({ control }).errors.root?.server?.message;

  // Save is in the header, so the user may be scrolled far from the banner.
  // RHF clears the error on the next submit, so a repeated failure runs this again.
  useEffect(() => {
    if (serverError === undefined) return;
    scrollRef.current?.scrollTo({ y: 0, animated: true });
    AccessibilityInfo.announceForAccessibility(`${errorTitle} ${serverError}`);
  }, [serverError, errorTitle]);

  return (
    <>
      <KeyboardAwareScrollView
        ref={scrollRef}
        style={styles.screen}
        contentContainerStyle={styles.content}
        contentInsetAdjustmentBehavior="automatic"
        bottomOffset={KEYBOARD_BOTTOM_OFFSET}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
      >
        {serverError !== undefined && (
          <View style={styles.error} role="alert">
            <Text style={styles.errorTitle}>{errorTitle}</Text>
            <Text style={styles.errorText}>{serverError}</Text>
          </View>
        )}
        {children}
      </KeyboardAwareScrollView>
    </>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: theme.color.background,
    },
    content: {
      gap: theme.spacing.md,
      padding: theme.spacing.md,
      paddingBottom: theme.spacing.lg * 2,
    },
    error: {
      gap: theme.spacing.xs,
      padding: theme.spacing.md,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      borderColor: theme.color.danger,
      backgroundColor: theme.color.surface,
    },
    errorTitle: {
      fontSize: 15,
      fontWeight: "600",
      color: theme.color.danger,
    },
    errorText: {
      fontSize: 15,
      color: theme.color.danger,
    },
  }),
);
