import { valibotResolver } from "@hookform/resolvers/valibot";
import { router } from "expo-router";
import { useForm } from "react-hook-form";
import { StyleSheet, View } from "react-native";

import { FormScreen } from "@/components/form/form-screen";
import { useDiscardGuard } from "@/components/form/use-discard-guard";
import { useFormSubmit } from "@/components/form/use-form-submit";
import { Card, showToast, Text } from "@/components/ui";
import { useSalesUnit } from "@/features/sales/sales.queries";
import { useT } from "@/shared/i18n";
import { themed } from "@/shared/theme";

import { ReferenceFields } from "./customer-fields";
import { RequiredReferenceSchema, type RequiredReferenceInput, type RequiredReferenceValues } from "./customer-schema";
import { useAddReference, useReference, useUpdateReference } from "./customers.queries";
import type { NewReference } from "./customers.types";
import { FormLoading, FormMessage, SaveBar } from "./form-parts";

const EMPTY: NewReference = { name: "", phoneNumber: "", email: "", address: "", comments: "" };

/** Add a reference to a saved client (CUST-80, 83, 86). Needs `can_edit_customer`. */
export function AddReferenceScreen({ customerId }: { customerId: string }) {
  const { mutateAsync } = useAddReference(customerId);
  return (
    <ReferenceGate>
      <ReferenceForm initial={EMPTY} onSave={mutateAsync} />
    </ReferenceGate>
  );
}

/** Edit a saved reference (CUST-80, 84, 86). Needs `can_edit_customer`. */
export function EditReferenceScreen({ referenceId }: { referenceId: string }) {
  const t = useT();
  const reference = useReference(referenceId);
  const { mutateAsync } = useUpdateReference(referenceId);
  if (reference.isPending) return <FormLoading />;
  if (reference.isError) {
    return (
      <FormMessage
        icon="warning"
        title={t.customers.detail.loadError}
        action={{ label: t.customers.detail.retry, onPress: () => void reference.refetch() }}
      />
    );
  }
  if (!reference.data) return <FormMessage title={t.customers.errors.referenceNotFound} />;
  return (
    <ReferenceGate>
      <ReferenceForm initial={reference.data} onSave={mutateAsync} />
    </ReferenceGate>
  );
}

/** Shows its form only when the unit lets the device edit clients. */
function ReferenceGate({ children }: { children: React.ReactNode }) {
  const t = useT();
  const unit = useSalesUnit();
  if (unit.isPending) return <FormLoading />;
  if (!unit.data?.canEditCustomer) return <FormMessage icon="lock" title={t.customers.errors.noPermission} />;
  return children;
}

function ReferenceForm({ initial, onSave }: { initial: NewReference; onSave: (reference: NewReference) => Promise<unknown> }) {
  const t = useT();
  const text = t.customers.form;
  const { control, handleSubmit, setError, setFocus } = useForm<RequiredReferenceInput, unknown, RequiredReferenceValues>({
    resolver: valibotResolver(RequiredReferenceSchema),
    defaultValues: {
      name: initial.name,
      phoneNumber: initial.phoneNumber,
      email: initial.email,
      address: initial.address,
      comments: initial.comments,
    },
    mode: "onTouched",
  });
  const allowLeave = useDiscardGuard(control, { title: text.referenceDiscardTitle });

  const save = useFormSubmit({
    handleSubmit,
    setError,
    onSubmit: async (values) => {
      await onSave(values);
      showToast(t.customers.toast.referenceSaved);
      allowLeave();
      router.back();
    },
  });

  return (
    <View style={styles.screen}>
      <FormScreen control={control} errorTitle={text.saveReferenceFailed}>
        <Card style={styles.card}>
          <Text variant="label" weight="bold" role="heading">
            {text.reference}
          </Text>
          <ReferenceFields control={control} setFocus={setFocus} />
        </Card>
      </FormScreen>
      <SaveBar control={control} label={text.saveReference} onSave={save} />
    </View>
  );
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
  }),
);
