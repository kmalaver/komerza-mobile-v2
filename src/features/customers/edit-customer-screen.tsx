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

import { VerifiedIdentityCard } from "@/features/identity/verified-identity-card";

import { CustomerFields, documentTypeName } from "./customer-fields";
import { customerSchemaWithout, type CustomerFormInput, type CustomerFormValues } from "./customer-schema";
import { useCustomer, useDocumentTypes, useUpdateCustomer } from "./customers.queries";
import type { Customer, IdentityField } from "./customers.types";
import { FormLoading, FormMessage, SaveBar } from "./form-parts";

/**
 * Edit client (CUST-70..78): the registration form, filled in. Needs the
 * unit's `can_edit_customer`. Fields verified with the document are shown
 * read only and never written (CUST-72).
 */
export function EditCustomerScreen({ id }: { id: string }) {
  const t = useT();
  const customer = useCustomer(id);
  const unit = useSalesUnit();

  if (customer.isPending || unit.isPending) return <FormLoading />;
  if (customer.isError || unit.isError) {
    return (
      <FormMessage
        icon="warning"
        title={t.customers.detail.loadError}
        action={{
          label: t.customers.detail.retry,
          onPress: () => {
            void customer.refetch();
            void unit.refetch();
          },
        }}
      />
    );
  }
  if (!customer.data) {
    return <FormMessage title={t.customers.detail.notFound} message={t.customers.detail.notFoundHint} />;
  }
  if (!unit.data?.canEditCustomer) return <FormMessage icon="lock" title={t.customers.errors.noPermission} />;
  return <EditCustomerForm customer={customer.data} />;
}

function EditCustomerForm({ customer }: { customer: Customer }) {
  const t = useT();
  const text = t.customers.form;
  const locked = new Set(customer.lockedFields);
  const { control, handleSubmit, setError, setFocus } = useForm<CustomerFormInput, unknown, CustomerFormValues>({
    resolver: valibotResolver(customerSchemaWithout(locked)),
    defaultValues: {
      documentTypeId: customer.documentTypeId,
      documentNumber: customer.documentNumber,
      firstName: customer.firstName,
      lastName: customer.lastName,
      alias: customer.alias,
      birthDate: customer.birthDate,
      email: customer.email,
      phoneNumber: customer.phoneNumber,
      address: customer.address,
      neighborhood: customer.neighborhood,
      comments: customer.comments,
    },
    mode: "onTouched",
  });
  const allowLeave = useDiscardGuard(control, { title: text.editDiscardTitle });
  const { mutateAsync: updateCustomer } = useUpdateCustomer(customer.id);

  const save = useFormSubmit({
    handleSubmit,
    setError,
    onSubmit: async (values) => {
      await updateCustomer(values);
      showToast(t.customers.toast.updated);
      allowLeave();
      router.back();
    },
  });

  return (
    <View style={styles.screen}>
      <FormScreen control={control} errorTitle={text.saveChangesFailed}>
        {/* identity verification */}
        {locked.size > 0 && <LockedIdentity customer={customer} locked={locked} />}
        <Card style={styles.card}>
          <Text variant="label" weight="bold" role="heading">
            {text.personalInfo}
          </Text>
          <CustomerFields control={control} setFocus={setFocus} hidden={locked} />
        </Card>
      </FormScreen>
      <SaveBar control={control} label={text.saveChanges} onSave={save} />
    </View>
  );
}

/** identity verification: only the locked values, read only (CUST-72). */
function LockedIdentity({ customer, locked }: { customer: Customer; locked: ReadonlySet<IdentityField> }) {
  const t = useT();
  const documentTypes = useDocumentTypes();
  const type = locked.has("documentTypeId") ? documentTypes.data?.find((item) => item.id === customer.documentTypeId) : undefined;
  return (
    <>
      <VerifiedIdentityCard
        identity={{
          firstName: locked.has("firstName") ? customer.firstName : "",
          lastName: locked.has("lastName") ? customer.lastName : "",
          documentNumber: locked.has("documentNumber") ? customer.documentNumber : "",
          documentTypeId: null,
          birthDate: locked.has("birthDate") ? customer.birthDate : null,
        }}
        documentTypeLabel={type ? documentTypeName(type, t) : null}
      />
      <Text variant="bodySmall" color="muted">
        {t.identity.identityLocked}
      </Text>
    </>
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
