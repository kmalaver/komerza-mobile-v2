import { valibotResolver } from "@hookform/resolvers/valibot";
import dayjs from "dayjs";
import { router, Stack } from "expo-router";
import {
  useForm,
  useWatch,
  type Control,
  type DefaultValues,
} from "react-hook-form";
import { ActivityIndicator, Pressable, StyleSheet, Text } from "react-native";
import type * as v from "valibot";

import { FormDatePicker } from "@/components/form/form-date-picker";
import { FormInput } from "@/components/form/form-input";
import { FormNumberInput } from "@/components/form/form-number-input";
import { FormScreen } from "@/components/form/form-screen";
import { FormSelect } from "@/components/form/form-select";
import { useDiscardGuard } from "@/components/form/use-discard-guard";
import { useFormSubmit } from "@/components/form/use-form-submit";
import { MOCK_CITIES } from "@/features/sales/mock-cities";
import {
  MAX_INSTALLMENTS,
  MIN_AMOUNT,
  NewSaleSchema,
  PAYMENT_FREQUENCIES,
  type NewSale,
  type PaymentFrequency,
} from "@/features/sales/new-sale-schema";
import { useCreateSale } from "@/features/sales/sales.queries";
import { useT, type Messages } from "@/shared/i18n";
import { formatMoney } from "@/shared/i18n/format";
import { theme, themed } from "@/shared/theme";

const DEFAULT_FREQUENCY: PaymentFrequency = "weekly";

type NewSaleInput = v.InferInput<typeof NewSaleSchema>;

/** Every field starts defined, so `isDirty` has a baseline and `phone` passes `v.string()`. */
const DEFAULT_VALUES: DefaultValues<NewSaleInput> = {
  customerName: "",
  documentNumber: "",
  phone: "",
  cityId: null,
  frequency: DEFAULT_FREQUENCY,
  firstPaymentDate: "",
};

/** Server errors for these fields show on the field instead of the banner. */
const SALE_FIELDS = Object.keys(
  NewSaleSchema.entries,
) as (keyof NewSaleInput)[];

export default function NewSaleScreen() {
  const t = useT();
  const text = t.sales.form;
  // Destructured here: `formState` is a new object on every state change, but
  // the object `useForm` returns isn't, so the React Compiler would cache reads
  // through it (`form.formState.isSubmitting`).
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
  const allowLeave = useDiscardGuard(control, { title: text.discardTitle });

  // The draft stays intact until the save succeeds.
  const submit = useFormSubmit({
    handleSubmit,
    setError,
    fields: SALE_FIELDS,
    onSubmit: async (sale) => {
      const { id } = await createSale(sale);
      allowLeave();
      router.replace({ pathname: "/sales/[id]", params: { id } });
    },
  });

  const isSubmitting = formState.isSubmitting;
  // In render, not at module scope: labels follow the app language.
  const frequencyItems = PAYMENT_FREQUENCIES.map((id) => ({
    id,
    name: t.common.frequency[id],
  }));

  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () => (
            <SaveButton isSubmitting={isSubmitting} onPress={submit} text={text} />
          ),
        }}
      />
      <FormScreen control={control} errorTitle={text.saveFailed}>
        <Text style={styles.sectionTitle}>{text.customerSection}</Text>
        <FormInput
          control={control}
          name="customerName"
          label={text.customerName}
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
          label={text.documentNumber}
          description={text.documentNumberHint}
          keyboardType="number-pad"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => setFocus("phone")}
        />
        <FormInput
          control={control}
          name="phone"
          label={text.phone}
          optional
          keyboardType="phone-pad"
          autoComplete="tel"
          textContentType="telephoneNumber"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => setFocus("cityId")}
        />
        <FormSelect
          control={control}
          name="cityId"
          label={text.city}
          optional
          clearable
          placeholder={text.cityPlaceholder}
          items={MOCK_CITIES}
        />

        <Text style={styles.sectionTitle}>{text.loanSection}</Text>
        <FormNumberInput
          control={control}
          name="amount"
          label={text.amount}
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => setFocus("installments")}
        />
        <FormNumberInput
          control={control}
          name="installments"
          label={text.installments}
          returnKeyType="done"
          onSubmitEditing={() => setFocus("frequency")}
        />
        <FormSelect
          control={control}
          name="frequency"
          label={text.frequency}
          items={frequencyItems}
        />
        <FormDatePicker
          control={control}
          name="firstPaymentDate"
          label={text.firstPaymentDate}
          // Computed on render, not at module scope, so it doesn't go stale overnight.
          minDate={dayjs().format("YYYY-MM-DD")}
        />
        <InstallmentSummary control={control} />
      </FormScreen>
    </>
  );
}

function SaveButton({
  isSubmitting,
  onPress,
  text,
}: {
  isSubmitting: boolean;
  onPress: () => void;
  text: Messages["sales"]["form"];
}) {
  if (isSubmitting) {
    return (
      <ActivityIndicator
        color={theme.color.primary}
        accessibilityLabel={text.saving}
      />
    );
  }
  return (
    <Pressable
      onPress={onPress}
      hitSlop={12}
      role="button"
      accessibilityLabel={text.saveLabel}
    >
      <Text style={styles.saveText}>{text.save}</Text>
    </Pressable>
  );
}

/** Its own component so typing an amount re-renders only this, not the whole form. */
function InstallmentSummary({
  control,
}: {
  control: Control<NewSaleInput, unknown, NewSale>;
}) {
  const t = useT();
  const [amount, installments, frequency] = useWatch({
    control,
    name: ["amount", "installments", "frequency"],
  });
  const summary = getInstallmentSummary(t, amount, installments, frequency);
  if (summary === null) return null;

  return (
    <Text style={styles.summary} accessibilityLiveRegion="polite">
      {summary}
    </Text>
  );
}

/** "8 cuotas semanales de $ 18.750", or null until both numbers are usable. */
function getInstallmentSummary(
  t: Messages,
  total: number | undefined,
  count: number | undefined,
  frequency: PaymentFrequency | undefined,
) {
  if (total === undefined || count === undefined) return null;
  if (total < MIN_AMOUNT || count < 1 || count > MAX_INSTALLMENTS) return null;

  const each = formatMoney(Math.ceil(total / count));
  return t.sales.installmentSummary(count, each, frequency ?? DEFAULT_FREQUENCY);
}

const styles = themed((theme) =>
  StyleSheet.create({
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
    saveText: {
      fontSize: 17,
      fontWeight: "600",
      color: theme.color.primary,
    },
  }),
);
