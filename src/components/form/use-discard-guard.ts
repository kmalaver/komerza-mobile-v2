import { usePreventRemove } from "expo-router";
import { useState } from "react";
import { Alert } from "react-native";
import { useFormState, type Control, type FieldValues } from "react-hook-form";

import { useT } from "@/shared/i18n";

type DiscardGuardOptions = {
  /** Defaults to a generic "Discard changes?". */
  title?: string;
  message?: string;
};

/**
 * Keeps the user from losing a form by accident (back button, swipe, header
 * back): asks before discarding unsaved input, and blocks leaving while a
 * save is in flight, so the request can't finish on a closed screen and
 * navigate from there.
 *
 * Returns `allowLeave`: call it right before navigating away after a
 * successful save.
 */
export function useDiscardGuard<TFieldValues extends FieldValues>(
  control: Control<TFieldValues, any, any>,
  { title, message }: DiscardGuardOptions = {},
) {
  const t = useT();
  const { isDirty, isSubmitting } = useFormState({ control });
  const [isLeaving, setIsLeaving] = useState(false);

  const disablePrevention = usePreventRemove(
    (isDirty || isSubmitting) && !isLeaving,
    ({ repeat }) => {
      if (isSubmitting) return;
      Alert.alert(title ?? t.common.form.discardTitle, message ?? t.common.form.discardMessage, [
        { text: t.common.form.keepEditing, style: "cancel" },
        {
          text: t.common.form.discard,
          style: "destructive",
          onPress: () => {
            setIsLeaving(true);
            repeat();
          },
        },
      ]);
    },
  );

  return () => {
    setIsLeaving(true);
    disablePrevention();
  };
}
