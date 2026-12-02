import { usePreventRemove } from "expo-router";
import { useState } from "react";
import { useFormState, type Control, type FieldValues } from "react-hook-form";

import { confirm } from "@/components/ui";
import { useT } from "@/shared/i18n";

type DiscardGuardOptions = {
  /** Defaults to a generic "Discard changes?". */
  title?: string;
  message?: string;
  /**
   * Wizards: while set, back (header, gesture, hardware) calls it instead of
   * leaving, e.g. to go to the previous step.
   */
  onBack?: () => void;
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
  { title, message, onBack }: DiscardGuardOptions = {},
) {
  const t = useT();
  const { isDirty, isSubmitting } = useFormState({ control });
  const [isLeaving, setIsLeaving] = useState(false);

  const disablePrevention = usePreventRemove(
    (isDirty || isSubmitting || onBack !== undefined) && !isLeaving,
    async ({ repeat }) => {
      if (isSubmitting) return;
      if (onBack) {
        onBack();
        return;
      }
      const answer = await confirm({
        title: title ?? t.common.form.discardTitle,
        description: message ?? t.common.form.discardMessage,
        confirmLabel: t.common.form.discard,
        cancelLabel: t.common.form.keepEditing,
      });
      if (answer !== "confirm") return;
      setIsLeaving(true);
      repeat();
    },
  );

  return () => {
    setIsLeaving(true);
    disablePrevention();
  };
}
