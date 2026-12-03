import { valibotResolver } from "@hookform/resolvers/valibot";
import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { useController, useForm, useFormState, useWatch, type Control, type UseFormSetValue } from "react-hook-form";
import { ActivityIndicator, StyleSheet, View } from "react-native";

import { FormInput } from "@/components/form/form-input";
import { FormNumberInput } from "@/components/form/form-number-input";
import { FormPhotoInput } from "@/components/form/form-photo-input";
import { FormScreen } from "@/components/form/form-screen";
import { FormStepperInput } from "@/components/form/form-stepper-input";
import { useDiscardGuard } from "@/components/form/use-discard-guard";
import { useFormSubmit } from "@/components/form/use-form-submit";
import { ActionBar, ActionBarLink, Alert, Button, Card, Chip, EmptyState, showToast, Text } from "@/components/ui";
import type { GeoRecord } from "@/features/geolocation/geo.rules";
import { LocationChip } from "@/features/geolocation/location-chip";
import { useOperationLocation } from "@/features/geolocation/use-operation-location";
import { installmentValue } from "@/features/sales/sales.logic";
import { LocalWriteError } from "@/shared/data/local-write-error";
import { haptics } from "@/shared/haptics";
import { useT } from "@/shared/i18n";
import { formatMoney } from "@/shared/i18n/format";
import { theme, themed } from "@/shared/theme";

import {
  allowedPayment,
  APPROVAL_LOOKUP_TOLERANCE,
  APPROVAL_USE_TOLERANCE,
  installmentsSpanned,
  needsApproval,
  PAYMENT_METHODS,
  PAYMENT_MODES,
  paymentFigures,
} from "./collections.logic";
import { LoanSummary } from "./loan-summary";
import { usePaymentSale, useRegisterPayment, useRequestApproval } from "./collections.queries";
import type { PaymentApproval, PaymentSale } from "./collections.types";
import { createPaymentSchema, MAX_PHOTOS, type PaymentFormInput, type PaymentFormValues } from "./pay-schema";

type FormControl = Control<PaymentFormInput, unknown, PaymentFormValues>;

/** What the amount, installments and key depend on, from the loan alone. */
type Loan = { allowed: number; installmentAmount: number; maxInstallments: number; limit: number; approvals: PaymentApproval[] };

const FIELDS = ["mode", "installments", "otherAmount", "method", "approvalKey", "photos"] as const;
const DEFAULT_VALUES: PaymentFormInput = {
  mode: "quote",
  installments: 1,
  otherAmount: undefined,
  method: "cash",
  approvalKey: "",
  photos: [],
};

/** Pay a loan from the route or from its detail (Figma "Pagar venta", COLL-25..52). */
export function PayScreen({ saleId }: { saleId: string }) {
  const t = useT();
  const payment = usePaymentSale(saleId);
  if (payment.isPending) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={theme.colors.icon.muted} />
      </View>
    );
  }
  if (payment.isError) {
    return (
      <View style={styles.center}>
        <EmptyState icon="warning" title={t.sales.list.loadError} action={{ label: t.sales.list.retry, onPress: () => void payment.refetch() }} />
      </View>
    );
  }
  if (!payment.data) {
    return (
      <View style={styles.center}>
        <EmptyState title={t.sales.detail.notFound} action={{ label: t.sales.detail.back, onPress: () => router.back() }} />
      </View>
    );
  }
  return <PayForm data={payment.data} />;
}

function loanOf({ sale, paidInCash, maxPaymentLimit, approvals }: PaymentSale): Loan {
  const allowed = allowedPayment({ total: sale.total, paid: sale.paid, paidInCash });
  const installmentAmount = installmentValue(sale.total, sale.installments);
  return { allowed, installmentAmount, maxInstallments: installmentsSpanned(allowed, installmentAmount), limit: maxPaymentLimit, approvals };
}

function PayForm({ data }: { data: PaymentSale }) {
  const t = useT();
  const text = t.collections.pay;
  const { sale, lock } = data;
  const loan = loanOf(data);
  const { control, handleSubmit, setError, setFocus, setValue, trigger, getValues } = useForm<
    PaymentFormInput,
    unknown,
    PaymentFormValues
  >({
    resolver: valibotResolver(createPaymentSchema(loan.allowed)),
    defaultValues: DEFAULT_VALUES,
    mode: "onTouched",
  });
  const allowLeave = useDiscardGuard(control, { title: text.discardTitle });
  const location = useOperationLocation("payment");
  const { mutateAsync: registerPayment } = useRegisterPayment();
  const [submitting, setSubmitting] = useState(false);
  // Set right before the save runs; read by onSubmit.
  const geo = useRef<GeoRecord | null>(null);

  const save = useFormSubmit({
    handleSubmit,
    setError,
    fields: FIELDS,
    onSubmit: async (values) => {
      const { amount } = paymentFigures(values, loan);
      await registerPayment({
        saleId: sale.id,
        amount,
        method: values.method,
        approvalKey: values.approvalKey === "" ? null : values.approvalKey,
        newPhotos: values.photos.map((photo) => photo.uri),
        geo: geo.current,
      });
      showToast(text.saved);
      allowLeave();
      router.back();
    },
  });

  async function press() {
    if (!(await trigger())) {
      await save(); // shows the errors and focuses the first
      return;
    }
    const values = getValues();
    const { amount, count } = paymentFigures(values, loan);
    // COLL-43: past the limit the code must be an approved one of this amount.
    if (needsApproval(count, loan.limit) && !approvedFor(loan.approvals, amount, values.approvalKey)) {
      haptics.error();
      setError("approvalKey", { message: t.collections.errors.invalidKey });
      setFocus("approvalKey");
      return;
    }
    setSubmitting(true);
    try {
      const located = await location.acquire();
      if (!located.proceed) {
        haptics.warning();
        return;
      }
      geo.current = located.geo;
      await save();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <View style={styles.screen}>
      <FormScreen control={control} errorTitle={text.saveFailed}>
        <LoanSummary sale={sale} />
        {lock && <Alert tone="error" title={text.lockedTitle} lines={[lock === "renewed" ? t.collections.errors.renewed : t.collections.errors.pendingApplication]} />}
        <Text variant="h3" weight="bold">
          {text.type}
        </Text>
        <ChoiceChips
          control={control}
          name="mode"
          options={PAYMENT_MODES.map((id) => ({ id, label: text.modes[id] }))}
          onChange={() => setValue("otherAmount", undefined)}
        />
        <Card style={styles.fields}>
          <AmountFields control={control} loan={loan} />
          <View style={styles.field}>
            <Text variant="bodyMedium">{text.method}</Text>
            <ChoiceChips control={control} name="method" options={PAYMENT_METHODS.map((id) => ({ id, label: text.methods[id] }))} />
          </View>
          <FormPhotoInput control={control} name="photos" label={text.photos} max={MAX_PHOTOS} />
          <ApprovalSection control={control} setValue={setValue} loan={loan} saleId={sale.id} />
          <LocationChip mode={location.mode} />
        </Card>
      </FormScreen>
      <PayActionBar control={control} loan={loan} locked={lock !== null} busy={submitting || location.acquiring} onPress={press} />
    </View>
  );
}

/** COLL-33/35: one of several fixed choices, as chips (Figma's segmented buttons). */
function ChoiceChips<TName extends "mode" | "method">({
  control,
  name,
  options,
  onChange,
}: {
  control: FormControl;
  name: TName;
  options: { id: PaymentFormInput[TName]; label: string }[];
  onChange?: () => void;
}) {
  const {
    field: { value, onChange: setValue },
  } = useController({ control, name });
  return (
    <View style={styles.chips}>
      {options.map((option) => (
        <Chip
          key={option.id}
          label={option.label}
          selected={value === option.id}
          onSelectedChange={(on) => {
            if (!on || value === option.id) return;
            setValue(option.id);
            onChange?.();
          }}
        />
      ))}
    </View>
  );
}

/** Amount, and what sets it for the picked mode (COLL-28..32). Its own component so typing re-renders only it. */
function AmountFields({ control, loan }: { control: FormControl; loan: Loan }) {
  const text = useT().collections.pay;
  const [mode, installments, otherAmount] = useWatch({ control, name: ["mode", "installments", "otherAmount"] });
  const { amount } = paymentFigures({ mode, installments, otherAmount }, loan);
  return (
    <>
      {mode === "other" ? (
        <FormNumberInput control={control} name="otherAmount" label={text.amountToPay} leading={<Text color="muted">$</Text>} />
      ) : (
        <View style={styles.field}>
          <Text variant="bodyMedium">{text.amountToPay}</Text>
          <Text variant="h3" weight="bold">
            {formatMoney(amount)}
          </Text>
        </View>
      )}
      {mode === "quote" && (
        <FormStepperInput
          control={control}
          name="installments"
          label={text.installments}
          min={1}
          max={loan.maxInstallments}
          decreaseLabel={text.fewerInstallments}
          increaseLabel={text.moreInstallments}
        />
      )}
    </>
  );
}

/** COLL-43: an approved, unused code for about this amount. */
function approvedFor(approvals: PaymentApproval[], amount: number, key: string) {
  return approvals.some(
    (approval) => approval.status === "approved" && approval.code !== null && approval.code === key.trim() && Math.abs(approval.amount - amount) <= APPROVAL_USE_TOLERANCE,
  );
}

/**
 * COLL-38..42, as Figma shows it: past the unit's limit, a button asks the
 * office for a code; once asked the field appears and fills itself when the
 * office approves (the code arrives by sync).
 */
function ApprovalSection({
  control,
  setValue,
  loan,
  saleId,
}: {
  control: FormControl;
  setValue: UseFormSetValue<PaymentFormInput>;
  loan: Loan;
  saleId: string;
}) {
  const text = useT().collections.pay;
  const [mode, installments, otherAmount, key] = useWatch({ control, name: ["mode", "installments", "otherAmount", "approvalKey"] });
  const { errors } = useFormState({ control });
  const { mutateAsync: requestApproval, isPending } = useRequestApproval();
  const { amount, count } = paymentFigures({ mode, installments, otherAmount }, loan);
  const required = needsApproval(count, loan.limit);
  const requested = loan.approvals.some((a) => a.status === "pending" && Math.abs(a.amount - amount) <= APPROVAL_LOOKUP_TOLERANCE);
  const approved = loan.approvals.find(
    (a) => a.status === "approved" && a.code !== null && Math.abs(a.amount - amount) <= APPROVAL_USE_TOLERANCE,
  );
  const approvedCode = approved?.code ?? null;

  // The office's answer arrives from the database; fill the field once, when it's empty.
  useEffect(() => {
    if (required && approvedCode !== null && key === "") setValue("approvalKey", approvedCode);
  }, [required, approvedCode, key, setValue]);

  if (!required) return null;
  const wrong = errors.approvalKey !== undefined;
  const showField = requested || approvedCode !== null || key !== "";

  async function request() {
    try {
      await requestApproval({ saleId, count, amount });
      haptics.success();
      showToast(text.keyRequested);
    } catch (error) {
      haptics.error();
      showToast(error instanceof LocalWriteError ? error.message : text.saveFailed);
    }
  }

  return (
    <View style={styles.field}>
      {showField && (
        <FormInput
          control={control}
          name="approvalKey"
          label={text.key}
          placeholder={text.keyPlaceholder}
          description={requested && approvedCode === null ? text.keyWaiting : undefined}
          autoCapitalize="none"
        />
      )}
      {(!showField || wrong) && (
        <Button
          label={wrong ? text.requestNewKey : text.requestKey}
          variant="tertiary"
          icon="lock_open"
          fullWidth
          loading={isPending}
          onPress={request}
        />
      )}
    </View>
  );
}

/** Its own component so typing re-renders only this. */
function PayActionBar({
  control,
  loan,
  locked,
  busy,
  onPress,
}: {
  control: FormControl;
  loan: Loan;
  locked: boolean;
  busy: boolean;
  onPress: () => void;
}) {
  const text = useT().collections.pay;
  const [mode, installments, otherAmount, key] = useWatch({ control, name: ["mode", "installments", "otherAmount", "approvalKey"] });
  const { isSubmitting } = useFormState({ control });
  const { amount, count } = paymentFigures({ mode, installments, otherAmount }, loan);
  const waitingForKey = needsApproval(count, loan.limit) && key.trim() === "";
  const empty = mode === "other" ? otherAmount === undefined : amount <= 0;
  return (
    <ActionBar>
      <Button
        label={text.register}
        fullWidth
        disabled={locked || waitingForKey || empty}
        loading={isSubmitting || busy}
        onPress={onPress}
      />
      <ActionBarLink label={text.cancel} disabled={isSubmitting || busy} onPress={() => router.back()} />
    </ActionBar>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: theme.colors.surface.default,
    },
    center: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      padding: theme.spacing.md,
      backgroundColor: theme.colors.surface.default,
    },
    fields: {
      gap: theme.spacing.lg,
      padding: theme.spacing.lg,
    },
    field: {
      gap: theme.spacing.sm,
    },
    chips: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: theme.spacing.sm,
    },
  }),
);
