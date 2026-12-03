import { valibotResolver } from "@hookform/resolvers/valibot";
import { router } from "expo-router";
import { useRef, useState } from "react";
import { useForm, useFormState, type Control } from "react-hook-form";
import { ActivityIndicator, StyleSheet, View } from "react-native";

import { FormInput } from "@/components/form/form-input";
import { FormScreen } from "@/components/form/form-screen";
import { FormSelect } from "@/components/form/form-select";
import { useDiscardGuard } from "@/components/form/use-discard-guard";
import { useFormSubmit } from "@/components/form/use-form-submit";
import { ActionBar, ActionBarLink, Alert, Button, Card, EmptyState, showToast, Text } from "@/components/ui";
import type { GeoRecord } from "@/features/geolocation/geo.rules";
import { LocationChip } from "@/features/geolocation/location-chip";
import { useOperationLocation } from "@/features/geolocation/use-operation-location";
import { haptics } from "@/shared/haptics";
import { useT } from "@/shared/i18n";
import { theme, themed } from "@/shared/theme";

import { usePaymentSale, useRegisterUnpayment, useUnpaymentReasons } from "./collections.queries";
import type { PaymentSale } from "./collections.types";
import { LoanSummary } from "./loan-summary";
import { MAX_COMMENTS, UnpaymentSchema, type UnpaymentFormInput, type UnpaymentFormValues } from "./unpay-schema";

const FIELDS = ["reasonId", "comments"] as const;

/** Register a missed payment: a visit that collected nothing, with its reason (Figma "No pago", COLL-53..57). */
export function UnpayScreen({ saleId }: { saleId: string }) {
  const t = useT();
  const payment = usePaymentSale(saleId);
  const reasons = useUnpaymentReasons();
  if (payment.isPending || reasons.isPending) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={theme.colors.icon.muted} />
      </View>
    );
  }
  if (payment.isError || reasons.isError) {
    return (
      <View style={styles.center}>
        <EmptyState
          icon="warning"
          title={t.sales.list.loadError}
          action={{
            label: t.sales.list.retry,
            onPress: () => {
              void payment.refetch();
              void reasons.refetch();
            },
          }}
        />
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
  return <UnpayForm data={payment.data} reasons={reasons.data} />;
}

function UnpayForm({ data, reasons }: { data: PaymentSale; reasons: { id: string; name: string }[] }) {
  const t = useT();
  const text = t.collections.unpay;
  const { sale, lock } = data;
  const { control, handleSubmit, setError, trigger } = useForm<UnpaymentFormInput, unknown, UnpaymentFormValues>({
    resolver: valibotResolver(UnpaymentSchema),
    defaultValues: { reasonId: "", comments: "" },
    mode: "onTouched",
  });
  const allowLeave = useDiscardGuard(control, { title: text.discardTitle });
  const location = useOperationLocation("unpayment");
  const { mutateAsync: registerUnpayment } = useRegisterUnpayment();
  const [submitting, setSubmitting] = useState(false);
  // Set right before the save runs; read by onSubmit.
  const geo = useRef<GeoRecord | null>(null);

  const save = useFormSubmit({
    handleSubmit,
    setError,
    fields: FIELDS,
    onSubmit: async (values) => {
      await registerUnpayment({ saleId: sale.id, reasonId: values.reasonId, comments: values.comments, geo: geo.current });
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
          {text.details}
        </Text>
        <Card style={styles.fields}>
          <FormSelect
            control={control}
            name="reasonId"
            label={text.reason}
            placeholder={text.reasonPlaceholder}
            items={reasons}
            description={reasons.length === 0 ? text.noReasons : undefined}
          />
          <FormInput control={control} name="comments" label={text.comments} multiline maxLength={MAX_COMMENTS} optional />
          <LocationChip mode={location.mode} />
        </Card>
      </FormScreen>
      <UnpayActionBar control={control} locked={lock !== null || reasons.length === 0} busy={submitting || location.acquiring} onPress={press} />
    </View>
  );
}

/** Its own component so it reads the submit state itself. */
function UnpayActionBar({
  control,
  locked,
  busy,
  onPress,
}: {
  control: Control<UnpaymentFormInput, unknown, UnpaymentFormValues>;
  locked: boolean;
  busy: boolean;
  onPress: () => void;
}) {
  const text = useT().collections.unpay;
  const { isSubmitting } = useFormState({ control });
  return (
    <ActionBar>
      <Button label={text.register} fullWidth disabled={locked} loading={isSubmitting || busy} onPress={onPress} />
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
  }),
);
