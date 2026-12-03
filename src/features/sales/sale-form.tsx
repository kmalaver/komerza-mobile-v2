import { valibotResolver } from "@hookform/resolvers/valibot";
import { router } from "expo-router";
import { useRef, useState } from "react";
import { useForm, useFormState, useWatch, type Control, type DefaultValues } from "react-hook-form";
import { StyleSheet, View } from "react-native";

import { FormInput } from "@/components/form/form-input";
import { FormNumberInput } from "@/components/form/form-number-input";
import { FormPhotoInput } from "@/components/form/form-photo-input";
import { FormScreen } from "@/components/form/form-screen";
import { FormSelect } from "@/components/form/form-select";
import { FormStepperInput } from "@/components/form/form-stepper-input";
import { useDiscardGuard } from "@/components/form/use-discard-guard";
import { useFormSubmit } from "@/components/form/use-form-submit";
import {
  ActionBar,
  ActionBarLink,
  ActionBarSummary,
  Alert,
  Button,
  Card,
  confirm,
  DataText,
  Input,
  PhotoStrip,
  SellCardHeader,
  showToast,
  Text,
} from "@/components/ui";
import type { GeoRecord } from "@/features/geolocation/geo.rules";
import { LocationChip } from "@/features/geolocation/location-chip";
import { useOperationLocation } from "@/features/geolocation/use-operation-location";
import { ensureIdentity } from "@/features/identity/identity-gate";
import { canContinue } from "@/features/identity/identity.rules";
import { haptics } from "@/shared/haptics";
import { useT, type Messages } from "@/shared/i18n";
import { formatDate, formatMoney } from "@/shared/i18n/format";
import { themed } from "@/shared/theme";

import { addDays, dateInZone, installmentDates, scheduleStart, SEMI_MONTHLY_DAY } from "./installments";
import { reasonText } from "./sale-reasons";
import { MAX_COMMENTS, MAX_INSTALLMENTS, MAX_PHOTOS, SaleSchema, type SaleFormInput, type SaleFormValues } from "./sale-schema";
import {
  customerCode,
  directSaleReasons,
  enabledFrequencies,
  installmentValue,
  totalWithInterest,
  type DirectSaleReason,
} from "./sales.logic";
import { useCreatePresale, useCreateSale, useUpdateSale } from "./sales.queries";
import type { CustomerLoanState, PaymentFrequency, Sale, SaleCustomer, SaleInput, SalesUnit } from "./sales.types";

type FormControl = Control<SaleFormInput, unknown, SaleFormValues>;
type SubmitKind = "sale" | "presale";

/** Server errors for these fields would show on the field. */
const FIELDS = ["amount", "frequency", "installments", "interestRate", "paymentDay", "comments", "photos"] as const;

export type SaleFormProps = { customer: SaleCustomer; unit: SalesUnit } & (
  | { mode: "create"; loanState: CustomerLoanState }
  | { mode: "edit"; sale: Sale }
);

/**
 * New loan, application or edit (Figma "Nueva venta", "Editar venta").
 * The terms are checked against the unit's rules as they're typed: outside
 * them only "Enviar a estudio" is offered (SALE-32..36). The payment start
 * is tomorrow in the unit's time zone; only the payment day is chosen.
 */
export function SaleForm(props: SaleFormProps) {
  const { mode, customer, unit } = props;
  const t = useT();
  const text = t.sales.form;
  const { control, formState, handleSubmit, setError, setFocus, setValue, trigger, getValues } = useForm<
    SaleFormInput,
    unknown,
    SaleFormValues
  >({
    resolver: valibotResolver(SaleSchema),
    defaultValues: mode === "edit" ? editValues(props.sale) : createValues(unit),
    mode: "onTouched",
  });
  const allowLeave = useDiscardGuard(control, { title: text.discardTitle });
  const location = useOperationLocation("sale", { enabled: mode === "create" });
  const { mutateAsync: createSale } = useCreateSale();
  const { mutateAsync: createPresale } = useCreatePresale();
  const { mutateAsync: updateSale } = useUpdateSale();
  const [submitting, setSubmitting] = useState<SubmitKind | null>(null);
  // Set right before the save runs; read by onSubmit.
  const geo = useRef<GeoRecord | null>(null);

  // Saved photos taken in this cash can be removed here; older ones stay (legacy SALE-94).
  const savedFiles = mode === "edit" ? props.sale.files : [];
  const removableFiles = savedFiles.filter((file) => file.removable);
  const lockedFiles = savedFiles.filter((file) => !file.removable);

  const toInput = (values: SaleFormValues): SaleInput => ({
    customerId: customer.id,
    amount: values.amount,
    interestRate: values.interestRate,
    installments: values.installments,
    frequency: values.frequency,
    paymentDay: values.frequency === "daily" ? null : values.paymentDay,
    comments: values.comments,
    newPhotos: values.photos.filter((photo) => !photo.id).map((photo) => photo.uri),
    removedFileIds: removableFiles.filter((file) => !values.photos.some((photo) => photo.id === file.id)).map((file) => file.id),
    geo: geo.current,
  });

  const saveSale = useFormSubmit({
    handleSubmit,
    setError,
    fields: FIELDS,
    onSubmit: async (values) => {
      if (mode === "edit") {
        await updateSale({ id: props.sale.id, input: toInput(values) });
        showToast(t.sales.toast.updated);
        allowLeave();
        router.back();
        return;
      }
      const { id } = await createSale(toInput(values));
      showToast(t.sales.toast.created);
      allowLeave();
      // SALE-42: to the new loan, with the tab under it (not the form or the client picker).
      router.dismissTo("/sales");
      router.navigate({ pathname: "/sales/[id]", params: { id } });
    },
  });
  const savePresale = useFormSubmit({
    handleSubmit,
    setError,
    fields: FIELDS,
    onSubmit: async (values) => {
      await createPresale(toInput(values));
      showToast(t.sales.toast.sentToReview);
      allowLeave();
      router.dismissTo("/sales");
    },
  });

  // SALE-38/39/40: once valid, ask about missing photos, verify the identity, get the location; then save.
  async function press(kind: SubmitKind) {
    if (!(await trigger())) {
      await (kind === "sale" ? saveSale() : savePresale()); // shows the errors and focuses the first
      return;
    }
    if (mode === "create" && getValues("photos").length === 0) {
      haptics.warning();
      const answer = await confirm({
        title: text.noPhotosTitle,
        description: text.noPhotosMessage,
        confirmLabel: text.addPhotos,
        cancelLabel: text.continueWithout,
      });
      if (answer === "dismiss") return;
      if (answer === "confirm") {
        setFocus("photos");
        return;
      }
    }
    setSubmitting(kind);
    // .finally, not try/finally: the React Compiler can't compile a try without catch.
    await submit(kind).finally(() => setSubmitting(null));
  }

  async function submit(kind: SubmitKind) {
    let saveAs = kind;
    geo.current = null;
    if (mode === "create") {
      // identity verification (IDV-62): when the organization asks; "allow_as_presale" sends an application instead.
      const identity = await ensureIdentity({ customerId: customer.id, trigger: "credit" });
      if (!canContinue(identity)) return;
      if (identity === "allow_as_presale") saveAs = "presale";
      const located = await location.acquire(saveAs);
      if (!located.proceed) {
        haptics.warning();
        return;
      }
      geo.current = located.geo;
    }
    await (saveAs === "sale" ? saveSale() : savePresale());
  }

  // SALE-24: another frequency brings its own defaults; the payment day options differ.
  function onFrequencyChange(frequency: PaymentFrequency | null) {
    const config = frequency ? unit.frequencies[frequency] : undefined;
    if (config) {
      setValue("interestRate", config.interestRate, { shouldValidate: true });
      if (config.installmentsCount > 0) setValue("installments", config.installmentsCount, { shouldValidate: true });
    }
    setValue("paymentDay", null);
  }

  // The loan's own frequency stays selectable on edit, even if it's no longer enabled.
  const frequencies = enabledFrequencies(unit);
  if (mode === "edit" && !frequencies.includes(props.sale.frequency)) frequencies.unshift(props.sale.frequency);
  const frequencyItems = frequencies.map((id) => ({ id, name: t.common.frequency[id] }));
  const name = `${customer.firstName} ${customer.lastName}`.trim() || "-";

  return (
    <View style={styles.screen}>
      <FormScreen control={control} errorTitle={text.saveFailed}>
        <Card style={styles.card}>
          <SellCardHeader name={name} alias={customer.alias} subtitle={t.sales.card.customerId(customerCode(customer))} avatar />
          {mode === "create" && <CustomerNotice loanState={props.loanState} t={t} />}
          <FormNumberInput
            control={control}
            name="amount"
            label={text.amount}
            leading={<Text color="muted">$</Text>}
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => setFocus("installments")}
          />
          <FormSelect
            control={control}
            name="frequency"
            label={text.frequency}
            placeholder={text.frequencyPlaceholder}
            items={frequencyItems}
            onValueChange={onFrequencyChange}
            description={frequencyItems.length === 0 ? text.noFrequencies : undefined}
          />
          <FormStepperInput
            control={control}
            name="installments"
            label={text.installments}
            min={1}
            max={MAX_INSTALLMENTS}
            decreaseLabel={text.fewerInstallments}
            increaseLabel={text.moreInstallments}
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => setFocus("interestRate")}
          />
          <FormNumberInput
            control={control}
            name="interestRate"
            label={text.interest}
            decimals={2}
            allowNegative
            trailing={<Text color="muted">%</Text>}
          />
          <InstallmentValue control={control} label={text.installmentValue} />
          <TermsNotice control={control} unit={unit} mode={mode} t={t} />
          <PaymentDayField control={control} unit={unit} sale={mode === "edit" ? props.sale : null} t={t} />
          <FormInput control={control} name="comments" label={text.comments} multiline maxLength={MAX_COMMENTS} optional />
          {lockedFiles.length > 0 && (
            <DataText label={text.photos}>
              <PhotoStrip uris={lockedFiles.map((file) => file.uri)} />
              <Text variant="bodySmall" color="muted">
                {text.keptPhotos}
              </Text>
            </DataText>
          )}
          <FormPhotoInput
            control={control}
            name="photos"
            label={text.photos}
            max={MAX_PHOTOS - lockedFiles.length}
          />
          <LocationChip mode={location.mode} />
        </Card>
      </FormScreen>
      <SaleActionBar
        control={control}
        mode={mode}
        unit={unit}
        loanState={mode === "create" ? props.loanState : null}
        isDirty={formState.isDirty}
        submitting={submitting}
        locating={location.acquiring}
        onPress={press}
      />
    </View>
  );
}

/** SALE-29: read-only, follows amount, interest and installments as they're typed. */
function InstallmentValue({ control, label }: { control: FormControl; label: string }) {
  const [amount, interest, installments] = useWatch({ control, name: ["amount", "interestRate", "installments"] });
  const value =
    amount !== undefined && interest !== undefined && installments
      ? formatMoney(installmentValue(totalWithInterest(amount, interest), installments))
      : "";
  return (
    <View style={styles.field}>
      <Text variant="bodyMedium" color="muted">
        {label}
      </Text>
      <Input value={value} editable={false} accessibilityLabel={label} />
    </View>
  );
}

/**
 * SALE-31: none for daily; a weekday for weekly; a weekday or "15 and 30"
 * for semi-monthly; a day of the month for monthly. Optional. Shows when the
 * first installment falls, computed like the server will.
 */
function PaymentDayField({ control, unit, sale, t }: { control: FormControl; unit: SalesUnit; sale: Sale | null; t: Messages }) {
  const text = t.sales.form;
  const [frequency, paymentDay, installments] = useWatch({ control, name: ["frequency", "paymentDay", "installments"] });
  if (frequency === "daily" || !frequency) return null;

  const weekdays = text.weekdays.map((name, id) => ({ id, name }));
  const items =
    frequency === "monthly"
      ? Array.from({ length: 31 }, (_, i) => ({ id: i + 1, name: text.dayOfMonth(i + 1) }))
      : frequency === "biweekly"
        ? [...weekdays, { id: SEMI_MONTHLY_DAY, name: text.semiMonthly }]
        : weekdays;

  // Create: tomorrow in the unit's time zone (what the repository sends). Edit: the loan's own start.
  const start = sale
    ? scheduleStart({ paymentStartDate: sale.paymentStartDate, createdAt: sale.createdAt, timeZone: unit.timeZone })
    : addDays(dateInZone(new Date(), unit.timeZone), 1);
  const [first] = installmentDates({ start, frequency, count: Math.max(1, installments ?? 1), paymentDay: paymentDay ?? null });

  return (
    <FormSelect
      control={control}
      name="paymentDay"
      label={text.paymentDay}
      placeholder={text.paymentDayPlaceholder}
      items={items}
      clearable
      optional
      // Noon, so the calendar day doesn't shift with the device's time zone.
      description={first ? text.firstInstallment(formatDate(new Date(`${first}T12:00:00`), "long")) : undefined}
    />
  );
}

/** SALE-32/33: why these terms can't be a direct loan. Empty numbers count as 0; the schema reports them on the fields. */
function useDirectSaleReasons(control: FormControl, unit: SalesUnit): DirectSaleReason[] {
  const [amount, interestRate, installments, frequency] = useWatch({
    control,
    name: ["amount", "interestRate", "installments", "frequency"],
  });
  return frequency
    ? directSaleReasons({ amount: amount ?? 0, interestRate: interestRate ?? 0, installments: installments ?? 0, frequency }, unit)
    : [];
}

/** Under the terms, where the user sees the effect. Its own component so typing re-renders only it. */
function TermsNotice({ control, unit, mode, t }: { control: FormControl; unit: SalesUnit; mode: "create" | "edit"; t: Messages }) {
  const reasons = useDirectSaleReasons(control, unit);
  const text = t.sales.form;
  // SALE-90: an edit must still be a valid direct loan.
  if (reasons.length === 0) return null;
  return <Alert title={mode === "edit" ? text.cannotSave : text.onlyReview} lines={reasons.map((reason) => reasonText(reason, t))} />;
}

/** SALE-35: an active loan blocks both actions; a pending application blocks the review. */
function CustomerNotice({ loanState, t }: { loanState: CustomerLoanState; t: Messages }) {
  const text = t.sales.form;
  if (loanState.hasActiveSale) return <Alert tone="error" title={text.cannotCreate} lines={[text.customerHasActive]} />;
  if (loanState.hasPendingApplication) return <Alert lines={[text.pendingApplication]} />;
  return null;
}

/**
 * Bottom bar: total with interest and the actions. Its own component so
 * typing re-renders only this.
 */
function SaleActionBar({
  control,
  mode,
  unit,
  loanState,
  isDirty,
  submitting,
  locating,
  onPress,
}: {
  control: FormControl;
  mode: "create" | "edit";
  unit: SalesUnit;
  loanState: CustomerLoanState | null;
  isDirty: boolean;
  submitting: SubmitKind | null;
  locating: boolean;
  onPress: (kind: SubmitKind) => void;
}) {
  const t = useT();
  const text = t.sales.form;
  const [amount, interestRate] = useWatch({ control, name: ["amount", "interestRate"] });
  const reasons = useDirectSaleReasons(control, unit);
  const { isSubmitting } = useFormState({ control });
  const busy = isSubmitting || locating || submitting !== null;
  const total = totalWithInterest(amount ?? 0, interestRate ?? 0);

  if (mode === "edit") {
    return (
      <ActionBar>
        <ActionBarSummary label={text.total} value={formatMoney(total)} />
        <Button
          label={text.saveChanges}
          fullWidth
          disabled={!isDirty || reasons.length > 0 || (busy && submitting !== "sale")}
          loading={submitting === "sale"}
          onPress={() => onPress("sale")}
        />
        <ActionBarLink label={text.cancel} disabled={busy} onPress={() => router.back()} />
      </ActionBar>
    );
  }

  // SALE-35: an active loan blocks both; SALE-36: out of policy only allows review.
  const blocked = loanState?.hasActiveSale ?? false;
  const reviewBlocked = blocked || (loanState?.hasPendingApplication ?? false);
  return (
    <ActionBar>
      <ActionBarSummary label={text.total} value={formatMoney(total)} />
      <Button
        label={text.register}
        fullWidth
        disabled={blocked || reasons.length > 0 || (busy && submitting !== "sale")}
        loading={submitting === "sale"}
        onPress={() => onPress("sale")}
      />
      <Button
        label={text.submitForReview}
        variant="secondary"
        fullWidth
        disabled={reviewBlocked || (busy && submitting !== "presale")}
        loading={submitting === "presale"}
        onPress={() => onPress("presale")}
      />
      <ActionBarLink label={text.cancel} disabled={busy} onPress={() => router.back()} />
    </ActionBar>
  );
}

function createValues(unit: SalesUnit): DefaultValues<SaleFormInput> {
  // SALE-23: the first enabled frequency with its defaults.
  const [frequency] = enabledFrequencies(unit);
  const config = frequency ? unit.frequencies[frequency] : undefined;
  return {
    frequency,
    interestRate: config?.interestRate,
    installments: config && config.installmentsCount > 0 ? config.installmentsCount : undefined,
    paymentDay: null,
    comments: "",
    photos: [],
  };
}

/** SALE-86. The photos taken in this cash are form values, so they can be removed; the rest are read-only. */
function editValues(sale: Sale): DefaultValues<SaleFormInput> {
  return {
    amount: sale.amount,
    frequency: sale.frequency,
    installments: Math.trunc(sale.installments) || 1,
    interestRate: sale.interestRate,
    paymentDay: sale.paymentDay,
    comments: sale.comments,
    photos: sale.files.filter((file) => file.removable).map((file) => ({ id: file.id, uri: file.uri })),
  };
}

const styles = themed((theme) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: theme.colors.surface.default,
    },
    card: {
      gap: theme.spacing.lg,
      padding: theme.spacing.lg,
    },
    field: {
      gap: theme.spacing.sm,
    },
  }),
);
