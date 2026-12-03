import { valibotResolver } from "@hookform/resolvers/valibot";
import { router } from "expo-router";
import type { ReactNode } from "react";
import { useForm } from "react-hook-form";
import { StyleSheet, View } from "react-native";
import * as v from "valibot";

import { FormInput } from "@/components/form/form-input";
import { FormScreen } from "@/components/form/form-screen";
import { ActionBar, ActionBarLink, Button, Card, Text } from "@/components/ui";
import { CustomerSchema, MAX_TEXT } from "@/features/customers/customer-schema";
import { useCustomerLoanState } from "@/features/sales/sales.queries";
import { haptics } from "@/shared/haptics";
import { useT } from "@/shared/i18n";
import { themed } from "@/shared/theme";

/** CUST-50: the same rule as the personal info's document number. */
const DocumentSchema = v.object({ documentNumber: CustomerSchema.entries.documentNumber });

/**
 * Verify first, step 1 (CUST-50..59): the document, looked up (device, then
 * server) before anything else is typed, so an existing customer isn't
 * registered again and a verified one isn't verified (and charged) again.
 * `existingId`: the customer of this unit with that document.
 */
export function DocumentStep({
  defaultValue,
  busy,
  existingId,
  steps,
  onSubmit,
  onOther,
  onLeave,
}: {
  defaultValue: string;
  busy: boolean;
  existingId: string | null;
  steps: ReactNode;
  /** Gets the trimmed document (CUST-51). */
  onSubmit: (documentNumber: string) => void;
  /** "Usar otro documento" (CUST-55). */
  onOther: () => void;
  /** Right before leaving the screen to the existing customer or its loan. */
  onLeave: () => void;
}) {
  const t = useT();
  const text = t.identity;
  const { control, handleSubmit } = useForm<v.InferInput<typeof DocumentSchema>, unknown, v.InferOutput<typeof DocumentSchema>>({
    resolver: valibotResolver(DocumentSchema),
    defaultValues: { documentNumber: defaultValue },
    mode: "onSubmit",
  });

  const next = handleSubmit(
    (values) => onSubmit(values.documentNumber),
    () => haptics.error(),
  );

  return (
    <>
      <FormScreen control={control}>
        <Card style={styles.card}>
          <Text variant="label" weight="bold" role="heading">
            {text.documentStep.title}
          </Text>
          <Text variant="bodySmall" color="muted">
            {text.documentStep.hint}
          </Text>
          <FormInput
            control={control}
            name="documentNumber"
            label={t.customers.form.documentNumber}
            placeholder={t.customers.form.documentNumberPlaceholder}
            maxLength={MAX_TEXT}
            autoCapitalize="characters"
            autoCorrect={false}
            editable={!busy && existingId === null}
            returnKeyType="done"
            submitBehavior="blurAndSubmit"
            onSubmitEditing={() => void next()}
          />
        </Card>
        {existingId !== null && <ExistingCustomer customerId={existingId} />}
      </FormScreen>
      <ActionBar>
        {steps}
        {existingId === null ? (
          <>
            <Button label={text.documentStep.next} fullWidth loading={busy} onPress={() => void next()} />
            <ActionBarLink label={t.customers.form.cancel} disabled={busy} onPress={() => router.back()} />
          </>
        ) : (
          <ExistingActions
            customerId={existingId}
            onLeave={onLeave}
            onOther={onOther}
          />
        )}
      </ActionBar>
    </>
  );
}

/** CUST-53/54: "Ya es cliente", with a line when they have an active loan. */
function ExistingCustomer({ customerId }: { customerId: string }) {
  const text = useT().identity.existing;
  const loanState = useCustomerLoanState(customerId);
  return (
    <Card style={styles.card}>
      <Text variant="label" weight="bold" role="heading">
        {text.title}
      </Text>
      <Text variant="bodyMedium">{text.body}</Text>
      {loanState.data?.hasActiveSale && (
        <Text variant="bodySmall" color="muted">
          {text.hasActiveLoan}
        </Text>
      )}
    </Card>
  );
}

function ExistingActions({ customerId, onLeave, onOther }: { customerId: string; onLeave: () => void; onOther: () => void }) {
  const text = useT().identity.existing;
  const loanState = useCustomerLoanState(customerId);
  const hasActiveLoan = loanState.data?.hasActiveSale ?? false;
  return (
    <View style={styles.actions}>
      <Button
        label={hasActiveLoan ? text.goToCustomer : text.goToLoan}
        fullWidth
        disabled={loanState.data === undefined}
        onPress={() => {
          onLeave();
          if (hasActiveLoan) router.replace({ pathname: "/customers/[id]", params: { id: customerId } });
          else router.replace({ pathname: "/sales/new", params: { customerId } });
        }}
      />
      <ActionBarLink label={text.other} onPress={onOther} />
    </View>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    card: {
      gap: theme.spacing.lg,
      padding: theme.spacing.lg,
    },
    actions: {
      gap: theme.spacing.md,
    },
  }),
);
