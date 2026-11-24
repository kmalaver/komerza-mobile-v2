import { usePreventRemove } from "expo-router";
import { useState } from "react";
import { Alert } from "react-native";
import { useFormState, type Control, type FieldValues } from "react-hook-form";

type DiscardGuardOptions = {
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
  {
    title = "Discard changes?",
    message = "The information you entered will be lost.",
  }: DiscardGuardOptions = {},
) {
  const { isDirty, isSubmitting } = useFormState({ control });
  const [isLeaving, setIsLeaving] = useState(false);

  const disablePrevention = usePreventRemove(
    (isDirty || isSubmitting) && !isLeaving,
    ({ repeat }) => {
      if (isSubmitting) return;
      Alert.alert(title, message, [
        { text: "Keep editing", style: "cancel" },
        {
          text: "Discard",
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
