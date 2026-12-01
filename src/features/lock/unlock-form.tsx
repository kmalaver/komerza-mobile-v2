import { valibotResolver } from "@hookform/resolvers/valibot";
import * as Haptics from "expo-haptics";
import { useForm } from "react-hook-form";
import { StyleSheet, View } from "react-native";

import { FormInput } from "@/components/form/form-input";
import { Button } from "@/components/ui/button";
import { useT } from "@/shared/i18n";
import { themed } from "@/shared/theme";

import { useVerifyPassword } from "./lock.queries";
import { PASSWORD_LENGTH, UnlockSchema, type UnlockInput, type UnlockOutput } from "./unlock-schema";

const DEFAULT_VALUES: UnlockInput = { password: "" };

/**
 * Local password check, shared by the unlock screen (cold start) and the lock
 * overlay (back from background). Verified offline against the synced device
 * row; a wrong password shows on the field.
 */
export function UnlockForm({ onSuccess }: { onSuccess: () => void }) {
  const t = useT();
  const { mutateAsync: verifyPassword } = useVerifyPassword();
  const { control, formState, handleSubmit, setError } = useForm<UnlockInput, unknown, UnlockOutput>({
    resolver: valibotResolver(UnlockSchema),
    defaultValues: DEFAULT_VALUES,
    mode: "onTouched",
  });

  const submit = handleSubmit(
    async ({ password }) => {
      if (await verifyPassword(password)) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        onSuccess();
        return;
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setError("password", { type: "wrong", message: t.access.password.wrong }, { shouldFocus: true });
    },
    () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error),
  );

  return (
    <>
      <FormInput
        control={control}
        name="password"
        label={t.access.password.label}
        placeholder={t.access.password.placeholder}
        secureTextEntry
        keyboardType="number-pad"
        maxLength={PASSWORD_LENGTH}
        returnKeyType="go"
        submitBehavior="blurAndSubmit"
        onSubmitEditing={() => submit()}
      />
      <View style={styles.action}>
        <Button
          label={t.access.signIn}
          variant="tertiary"
          fullWidth
          loading={formState.isSubmitting}
          onPress={() => submit()}
        />
      </View>
    </>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    // Figma wraps the button in 16 above and below.
    action: {
      paddingVertical: theme.spacing.md,
    },
  }),
);
