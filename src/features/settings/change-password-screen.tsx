import { valibotResolver } from "@hookform/resolvers/valibot";
import { router } from "expo-router";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { StyleSheet, View } from "react-native";

import { FormInput } from "@/components/form/form-input";
import { FormScreen } from "@/components/form/form-screen";
import { useDiscardGuard } from "@/components/form/use-discard-guard";
import { useFormSubmit } from "@/components/form/use-form-submit";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Text } from "@/components/ui/text";
import { showToast } from "@/components/ui/toast";
import {
  CurrentPasswordSchema,
  newPasswordSchema,
  type CurrentPasswordInput,
  type NewPasswordInput,
} from "@/features/lock/change-password-schema";
import { useChangePassword, useVerifyPassword } from "@/features/lock/lock.queries";
import { PASSWORD_LENGTH } from "@/features/lock/unlock-schema";
import { haptics } from "@/shared/haptics";
import { useT } from "@/shared/i18n";
import { useIsOnline } from "@/shared/network";
import { themed } from "@/shared/theme";

/**
 * Change password in two steps (legacy change_pin): the current one, checked
 * locally against the synced device row, then the new one twice, sent to the
 * API. Unlock keeps using the device row, so the new password works once it
 * syncs down (AUTH-27).
 */
export function ChangePasswordScreen() {
  // The verified current password; null on step 1. Step 2 mounts fresh, so its fields start empty (AUTH-19).
  const [current, setCurrent] = useState<string | null>(null);

  return current === null ? (
    <CurrentPasswordStep onVerified={setCurrent} />
  ) : (
    <NewPasswordStep current={current} onBack={() => setCurrent(null)} />
  );
}

function CurrentPasswordStep({ onVerified }: { onVerified: (password: string) => void }) {
  const t = useT();
  const text = t.settings.changePassword;
  const { mutateAsync: verifyPassword } = useVerifyPassword();
  const { control, formState, handleSubmit, setError } = useForm<CurrentPasswordInput>({
    resolver: valibotResolver(CurrentPasswordSchema),
    defaultValues: { current: "" },
    mode: "onTouched",
  });

  const submit = handleSubmit(
    async ({ current }) => {
      if (await verifyPassword(current)) {
        onVerified(current);
        return;
      }
      // AUTH-18: the user can retype it.
      haptics.warning();
      setError("current", { type: "wrong", message: text.wrongCurrent }, { shouldFocus: true });
    },
    () => haptics.error(),
  );

  return (
    <FormScreen control={control}>
      <View style={styles.content}>
        <Text align="center">{text.hint}</Text>
        <Card style={styles.card}>
          <FormInput
            control={control}
            name="current"
            label={text.current}
            secureTextEntry
            keyboardType="number-pad"
            maxLength={PASSWORD_LENGTH}
            returnKeyType="go"
            submitBehavior="blurAndSubmit"
            onSubmitEditing={() => submit()}
          />
        </Card>
        <View style={styles.actions}>
          <Button label={text.continue} loading={formState.isSubmitting} onPress={() => submit()} fullWidth />
          <Button label={t.common.actions.cancel} variant="secondary" onPress={() => router.back()} fullWidth />
        </View>
      </View>
    </FormScreen>
  );
}

function NewPasswordStep({ current, onBack }: { current: string; onBack: () => void }) {
  const t = useT();
  const text = t.settings.changePassword;
  const isOnline = useIsOnline();
  const { mutateAsync: changePassword } = useChangePassword();
  const { control, formState, handleSubmit, setError, setFocus } = useForm<NewPasswordInput>({
    resolver: valibotResolver(newPasswordSchema(current)),
    defaultValues: { password: "", confirm: "" },
    mode: "onTouched",
  });
  // Back goes to step 1; Cancel leaves (AUTH-28: nothing is saved either way).
  const allowLeave = useDiscardGuard(control, { onBack });

  const submit = useFormSubmit({
    handleSubmit,
    setError,
    fields: ["password"],
    onSubmit: async ({ password }) => {
      await changePassword(password);
      showToast(text.done);
      allowLeave();
      router.back();
    },
  });

  return (
    <FormScreen control={control} errorTitle={text.failed}>
      <View style={styles.content}>
        <Text align="center">{text.hint}</Text>
        <Card style={styles.card}>
          <FormInput
            control={control}
            name="password"
            label={text.new}
            secureTextEntry
            keyboardType="number-pad"
            maxLength={PASSWORD_LENGTH}
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => setFocus("confirm")}
          />
          <FormInput
            control={control}
            name="confirm"
            label={text.confirm}
            secureTextEntry
            keyboardType="number-pad"
            maxLength={PASSWORD_LENGTH}
            returnKeyType="go"
            submitBehavior="blurAndSubmit"
            onSubmitEditing={() => submit()}
          />
        </Card>
        <View style={styles.actions}>
          <Button
            label={text.submit}
            loading={formState.isSubmitting}
            disabled={!isOnline}
            onPress={() => submit()}
            fullWidth
          />
          <Button
            label={t.common.actions.cancel}
            variant="secondary"
            onPress={() => {
              allowLeave();
              router.back();
            }}
            fullWidth
          />
          {!isOnline && (
            <Text color="muted" align="center">
              {t.common.errors.requiresConnection}
            </Text>
          )}
        </View>
      </View>
    </FormScreen>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    content: {
      gap: theme.spacing.md,
    },
    card: {
      gap: theme.spacing.md,
    },
    actions: {
      gap: theme.spacing.md,
      paddingHorizontal: theme.spacing.lg,
    },
  }),
);
