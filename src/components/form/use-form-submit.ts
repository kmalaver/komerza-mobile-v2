import * as Haptics from "expo-haptics";
import { useRef } from "react";
import type {
  FieldPath,
  FieldValues,
  UseFormHandleSubmit,
  UseFormSetError,
} from "react-hook-form";

import { ApiError, isNetworkError } from "@/shared/api/api-error";
import { LocalWriteError } from "@/shared/data/local-write-error";
import { getT } from "@/shared/i18n";

type UseFormSubmitOptions<TFieldValues extends FieldValues, TTransformed> = {
  handleSubmit: UseFormHandleSubmit<TFieldValues, TTransformed>;
  setError: UseFormSetError<TFieldValues>;
  /** Fields the server can report errors for; those errors show on the field instead of the banner. */
  fields?: readonly FieldPath<TFieldValues>[];
  /** Receives the parsed values. Throw to fail the save; navigate away on success. */
  onSubmit: (values: TTransformed) => Promise<void>;
};

/**
 * The submit handler for a form screen: validates (RHF focuses the first
 * invalid field), runs `onSubmit` once at a time, plays the success/error
 * haptic, and turns a thrown error into field errors or the banner message
 * (`root.server`, shown by FormScreen).
 */
export function useFormSubmit<TFieldValues extends FieldValues, TTransformed>({
  handleSubmit,
  setError,
  fields,
  onSubmit,
}: UseFormSubmitOptions<TFieldValues, TTransformed>) {
  // A ref, not `isSubmitting`: a second tap can land before the re-render.
  const isRunning = useRef(false);

  const submit = handleSubmit(
    async (values) => {
      try {
        await onSubmit(values);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch (error) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        applyServerError(error, setError, fields);
      }
    },
    () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    },
  );

  return async () => {
    if (isRunning.current) return;
    isRunning.current = true;
    try {
      await submit();
    } finally {
      isRunning.current = false;
    }
  };
}

/**
 * Shows a failed save in the form. API field errors for known `fields` go on
 * the field (the first one gets focus); everything else becomes a message
 * the user can act on, never a raw technical error.
 */
export function applyServerError<TFieldValues extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<TFieldValues>,
  fields: readonly FieldPath<TFieldValues>[] = [],
) {
  if (error instanceof ApiError) {
    const unmatched: string[] = [];
    let hasFieldError = false;
    for (const [name, message] of Object.entries(error.fieldErrors)) {
      if (fields.includes(name as FieldPath<TFieldValues>)) {
        setError(name as FieldPath<TFieldValues>, { type: "server", message }, {
          shouldFocus: !hasFieldError,
        });
        hasFieldError = true;
      } else {
        unmatched.push(message);
      }
    }
    if (unmatched.length > 0) {
      setError("root.server", { message: unmatched.join(" ") });
    } else if (!hasFieldError) {
      // 5xx messages are for developers.
      setError("root.server", { message: error.status < 500 ? error.message : getT().common.errors.generic });
    }
    return;
  }

  if (error instanceof LocalWriteError) {
    setError("root.server", { message: error.message });
    return;
  }

  if (isNetworkError(error)) {
    setError("root.server", { message: getT().common.errors.network });
    return;
  }

  // TODO: report to crash reporting once it's set up.
  console.error(error);
  setError("root.server", { message: getT().common.errors.generic });
}
