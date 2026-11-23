import { Host, Picker } from "@expo/ui";
import { Field, focus, handleSubmit, useField, useForm } from "@formisch/react-native";
import * as Haptics from "expo-haptics";
import { router, Stack, usePreventRemove } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { KeyboardAwareScrollView, KeyboardToolbar } from "react-native-keyboard-controller";

import { FormInput } from "@/components/form/form-input";
import { FormNumberInput } from "@/components/form/form-number-input";
import {
  NewSaleSchema,
  PAYMENT_FREQUENCIES,
  PAYMENT_FREQUENCY_LABELS,
  type PaymentFrequency,
} from "@/features/sales/new-sale-schema";
import { useCreateSale } from "@/features/sales/sales-api";
import { theme, themed } from "@/shared/theme";

const currency = new Intl.NumberFormat("es-CO", {
  style: "currency",
  currency: "COP",
  maximumFractionDigits: 0,
});

const DEFAULT_FREQUENCY: PaymentFrequency = "weekly";

/** Space kept between the focused input and the keyboard (includes the toolbar). */
const KEYBOARD_BOTTOM_OFFSET = 64;

export default function NewSaleScreen() {
  const form = useForm({
    schema: NewSaleSchema,
    initialInput: { frequency: DEFAULT_FREQUENCY },
    // Don't flag a field while it's being typed for the first time; once it
    // has an error, clear it as soon as it's fixed.
    validate: "blur",
    revalidate: "input",
  });
  const { mutateAsync: createSale } = useCreateSale();

  // Ask before throwing away a half-filled sale (back button, swipe, header back).
  // `form.isDirty`, not `isDirty(form)`: the React Compiler caches calls whose
  // arguments don't change, and `form` never does, so the call goes stale.
  const [isLeaving, setIsLeaving] = useState(false);
  const disablePrevention = usePreventRemove(form.isDirty && !isLeaving, ({ repeat }) => {
    Alert.alert("Discard this sale?", "The information you entered will be lost.", [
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
  });

  // Validates, focuses the first invalid field, and puts anything thrown here
  // in `form.errors`. The draft stays intact until the save succeeds.
  const submit = handleSubmit(form, async (sale) => {
    try {
      const { id } = await createSale(sale);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setIsLeaving(true);
      disablePrevention();
      router.replace({ pathname: "/sales/[id]", params: { id } });
    } catch (error) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      throw error;
    }
  });

  const isSubmitting = form.isSubmitting;
  const onSave = () => {
    if (!isSubmitting) submit();
  };

  // Field stores, read as properties for the same reason as `form.isDirty`.
  const amount = useField(form, { path: ["amount"] });
  const installments = useField(form, { path: ["installments"] });
  const frequency = useField(form, { path: ["frequency"] });
  const installmentSummary = getInstallmentSummary(amount.input, installments.input, frequency.input);

  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () => <SaveButton isSubmitting={isSubmitting} onPress={onSave} />,
        }}
      />
      <KeyboardAwareScrollView
        style={styles.screen}
        contentContainerStyle={styles.content}
        contentInsetAdjustmentBehavior="automatic"
        bottomOffset={KEYBOARD_BOTTOM_OFFSET}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
      >
        {form.errors && (
          <View style={styles.formError} role="alert">
            <Text style={styles.formErrorText}>Couldn&apos;t save the sale. {form.errors[0]}</Text>
          </View>
        )}

        <Text style={styles.sectionTitle}>Customer</Text>
        <FormInput
          of={form}
          path={["customerName"]}
          label="Full name"
          editable={!isSubmitting}
          autoCapitalize="words"
          autoComplete="name"
          textContentType="name"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => focus(form, { path: ["documentNumber"] })}
        />
        <FormInput
          of={form}
          path={["documentNumber"]}
          label="Document number"
          description="Digits only, without dots."
          editable={!isSubmitting}
          keyboardType="number-pad"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => focus(form, { path: ["phone"] })}
        />
        <FormInput
          of={form}
          path={["phone"]}
          label="Phone"
          optional
          editable={!isSubmitting}
          keyboardType="phone-pad"
          autoComplete="tel"
          textContentType="telephoneNumber"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => focus(form, { path: ["amount"] })}
        />

        <Text style={styles.sectionTitle}>Credit</Text>
        <FormNumberInput
          of={form}
          path={["amount"]}
          label="Amount"
          editable={!isSubmitting}
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => focus(form, { path: ["installments"] })}
        />
        <FormNumberInput
          of={form}
          path={["installments"]}
          label="Installments"
          editable={!isSubmitting}
          returnKeyType="done"
          onSubmitEditing={onSave}
        />
        <Field of={form} path={["frequency"]}>
          {(field) => (
            <View style={styles.pickerRow}>
              <Text style={styles.pickerLabel}>Payment frequency</Text>
              <Host matchContents>
                <Picker
                  selectedValue={field.input ?? DEFAULT_FREQUENCY}
                  onValueChange={(value: PaymentFrequency) => field.onChange(value)}
                  enabled={!isSubmitting}
                  accessibilityLabel="Payment frequency"
                >
                  {PAYMENT_FREQUENCIES.map((frequency) => (
                    <Picker.Item
                      key={frequency}
                      label={PAYMENT_FREQUENCY_LABELS[frequency]}
                      value={frequency}
                    />
                  ))}
                </Picker>
              </Host>
            </View>
          )}
        </Field>

        {installmentSummary && (
          <Text style={styles.summary} accessibilityLiveRegion="polite">
            {installmentSummary}
          </Text>
        )}
      </KeyboardAwareScrollView>
      {/* Prev/next/done above the keyboard; number pads have no return key. */}
      <KeyboardToolbar />
    </>
  );
}

function SaveButton({ isSubmitting, onPress }: { isSubmitting: boolean; onPress: () => void }) {
  if (isSubmitting) {
    return <ActivityIndicator color={theme.color.primary} accessibilityLabel="Saving sale" />;
  }
  return (
    <Pressable onPress={onPress} hitSlop={12} role="button" accessibilityLabel="Save sale">
      <Text style={styles.saveText}>Save</Text>
    </Pressable>
  );
}

/** "8 weekly payments of $18.750", or null until both numbers are usable. */
function getInstallmentSummary(
  total: number | undefined,
  count: number | undefined,
  frequency: PaymentFrequency | undefined,
) {
  if (total === undefined || count === undefined) return null;
  if (total < 1 || count < 1 || count > 120) return null;

  const each = currency.format(Math.ceil(total / count));
  const label = PAYMENT_FREQUENCY_LABELS[frequency ?? DEFAULT_FREQUENCY].toLowerCase();
  return `${count} ${label} ${count === 1 ? "payment" : "payments"} of ${each}`;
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
    sectionTitle: {
      marginTop: theme.spacing.sm,
      fontSize: 13,
      fontWeight: "600",
      textTransform: "uppercase",
      color: theme.color.muted,
    },
    pickerRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: theme.spacing.md,
    },
    pickerLabel: {
      flexShrink: 1,
      fontSize: 15,
      fontWeight: "500",
      color: theme.color.foreground,
    },
    summary: {
      padding: theme.spacing.md,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.color.surface,
      fontSize: 15,
      color: theme.color.foreground,
    },
    formError: {
      padding: theme.spacing.md,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      borderColor: theme.color.danger,
      backgroundColor: theme.color.surface,
    },
    formErrorText: {
      fontSize: 15,
      color: theme.color.danger,
    },
    saveText: {
      fontSize: 17,
      fontWeight: "600",
      color: theme.color.primary,
    },
  }),
);
