import { valibotResolver } from "@hookform/resolvers/valibot";
import * as Haptics from "expo-haptics";
import { router, Stack, usePreventRemove } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  KeyboardAwareScrollView,
  KeyboardToolbar,
} from "react-native-keyboard-controller";
import { useForm, useWatch, type DefaultValues } from "react-hook-form";
import type * as v from "valibot";

import { FormInput } from "@/components/form/form-input";
import { FormNumberInput } from "@/components/form/form-number-input";
import { FormSelect } from "@/components/form/form-select";
import { MOCK_CITIES } from "@/features/sales/mock-cities";
import {
  NewSaleSchema,
  PAYMENT_FREQUENCIES,
  type NewSale,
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

type NewSaleInput = v.InferInput<typeof NewSaleSchema>;

/** Every field starts defined, so `isDirty` has a baseline and `phone` passes `v.string()`. */
const DEFAULT_VALUES: DefaultValues<NewSaleInput> = {
  customerName: "",
  documentNumber: "",
  phone: "",
  cityId: null,
  frequency: DEFAULT_FREQUENCY,
};

const FREQUENCY_ITEMS = PAYMENT_FREQUENCIES.map((id) => ({
  id,
  name: PAYMENT_FREQUENCY_LABELS[id],
}));

/** Space kept between the focused input and the keyboard (includes the toolbar). */
const KEYBOARD_BOTTOM_OFFSET = 64;

export default function NewSaleScreen() {
  // Destructured here: `formState` is a new object on every state change, but
  // the object `useForm` returns isn't, so the React Compiler would cache reads
  // through it (`form.formState.isDirty`).
  const { control, formState, handleSubmit, setError, setFocus } = useForm<
    NewSaleInput,
    unknown,
    NewSale
  >({
    resolver: valibotResolver(NewSaleSchema),
    defaultValues: DEFAULT_VALUES,
    // Don't flag a field while it's being typed for the first time; once it
    // has been left, revalidate on every change so a fix clears the error.
    mode: "onTouched",
  });
  const { mutateAsync: createSale } = useCreateSale();

  // Ask before throwing away a half-filled sale (back button, swipe, header back).
  const [isLeaving, setIsLeaving] = useState(false);
  const disablePrevention = usePreventRemove(
    formState.isDirty && !isLeaving,
    ({ repeat }) => {
      Alert.alert(
        "Discard this sale?",
        "The information you entered will be lost.",
        [
          { text: "Keep editing", style: "cancel" },
          {
            text: "Discard",
            style: "destructive",
            onPress: () => {
              setIsLeaving(true);
              repeat();
            },
          },
        ],
      );
    },
  );

  // Validates and focuses the first invalid field. A failed save shows its
  // message above the form; the draft stays intact until the save succeeds.
  const submit = handleSubmit(async (sale) => {
    try {
      const { id } = await createSale(sale);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setIsLeaving(true);
      disablePrevention();
      router.replace({ pathname: "/sales/[id]", params: { id } });
    } catch (error) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setError("root.server", {
        message: error instanceof Error ? error.message : String(error),
      });
    }
  });

  const isSubmitting = formState.isSubmitting;
  const serverError = formState.errors.root?.server?.message;
  const onSave = () => {
    if (!isSubmitting) submit();
  };

  const [amount, installments, frequency] = useWatch({
    control,
    name: ["amount", "installments", "frequency"],
  });
  const installmentSummary = getInstallmentSummary(
    amount,
    installments,
    frequency,
  );

  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () => (
            <SaveButton isSubmitting={isSubmitting} onPress={onSave} />
          ),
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
        {serverError !== undefined && (
          <View style={styles.formError} role="alert">
            <Text style={styles.formErrorText}>
              Couldn&apos;t save the sale. {serverError}
            </Text>
          </View>
        )}

        <Text style={styles.sectionTitle}>Customer</Text>
        <FormInput
          control={control}
          name="customerName"
          label="Full name"
          editable={!isSubmitting}
          autoCapitalize="words"
          autoComplete="name"
          textContentType="name"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => setFocus("documentNumber")}
        />
        <FormInput
          control={control}
          name="documentNumber"
          label="Document number"
          description="Digits only, without dots."
          editable={!isSubmitting}
          keyboardType="number-pad"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => setFocus("phone")}
        />
        <FormInput
          control={control}
          name="phone"
          label="Phone"
          optional
          editable={!isSubmitting}
          keyboardType="phone-pad"
          autoComplete="tel"
          textContentType="telephoneNumber"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => setFocus("amount")}
        />
        <FormSelect
          control={control}
          name="cityId"
          label="City"
          optional
          clearable
          placeholder="Select a city"
          items={MOCK_CITIES}
          disabled={isSubmitting}
        />

        <Text style={styles.sectionTitle}>Credit</Text>
        <FormNumberInput
          control={control}
          name="amount"
          label="Amount"
          editable={!isSubmitting}
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => setFocus("installments")}
        />
        <FormNumberInput
          control={control}
          name="installments"
          label="Installments"
          editable={!isSubmitting}
          returnKeyType="done"
          onSubmitEditing={onSave}
        />
        <FormSelect
          control={control}
          name="frequency"
          label="Payment frequency"
          items={FREQUENCY_ITEMS}
          disabled={isSubmitting}
        />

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

function SaveButton({
  isSubmitting,
  onPress,
}: {
  isSubmitting: boolean;
  onPress: () => void;
}) {
  if (isSubmitting) {
    return (
      <ActivityIndicator
        color={theme.color.primary}
        accessibilityLabel="Saving sale"
      />
    );
  }
  return (
    <Pressable
      onPress={onPress}
      hitSlop={12}
      role="button"
      accessibilityLabel="Save sale"
    >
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
  const label =
    PAYMENT_FREQUENCY_LABELS[frequency ?? DEFAULT_FREQUENCY].toLowerCase();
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
