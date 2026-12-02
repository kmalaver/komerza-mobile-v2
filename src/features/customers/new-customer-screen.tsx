import { valibotResolver } from "@hookform/resolvers/valibot";
import { router } from "expo-router";
import { useState, type ReactNode } from "react";
import { useForm, useFormState, type Control, type DefaultValues } from "react-hook-form";
import { StyleSheet, View } from "react-native";

import { FormDatePicker } from "@/components/form/form-date-picker";
import { FormInput } from "@/components/form/form-input";
import { FormScreen } from "@/components/form/form-screen";
import { FormSelect } from "@/components/form/form-select";
import { useDiscardGuard } from "@/components/form/use-discard-guard";
import { useFormSubmit } from "@/components/form/use-form-submit";
import { ActionBar, ActionBarLink, ActionBarSteps, Button, Card, showToast, Text } from "@/components/ui";
import { haptics } from "@/shared/haptics";
import { useT, type Messages } from "@/shared/i18n";
import { themed } from "@/shared/theme";

import {
  CustomerSchema,
  isEmptyReference,
  latestBirthDate,
  MAX_COMMENTS,
  MAX_TEXT,
  ReferenceSchema,
  type CustomerFormInput,
  type CustomerFormValues,
  type ReferenceFormInput,
  type ReferenceFormValues,
} from "./customer-schema";
import { useCreateCustomer, useDocumentTypes } from "./customers.queries";
import type { DocumentType } from "./customers.types";

type Step = 1 | 2;
const STEPS = 2;

/** Every field starts defined, so `isDirty` has a baseline. */
const EMPTY_CUSTOMER: DefaultValues<CustomerFormInput> = {
  documentTypeId: "",
  documentNumber: "",
  firstName: "",
  lastName: "",
  alias: "",
  birthDate: null,
  email: "",
  phoneNumber: "",
  address: "",
  neighborhood: "",
  comments: "",
};
const EMPTY_REFERENCE: DefaultValues<ReferenceFormInput> = { name: "", phoneNumber: "", email: "", address: "", comments: "" };

const REFERENCE_FIELDS = ["name", "phoneNumber", "email", "address", "comments"] as const;

/**
 * New client (Figma "Nuevo cliente"): personal info, then an optional
 * reference (CUST-01..38, standard flow). Saved locally in one transaction;
 * then the new loan form opens for them, replacing this screen (CUST-09).
 * Back on the reference step returns to the personal info, keeping it.
 */
export function NewCustomerScreen() {
  const t = useT();
  const text = t.customers.form;
  const [step, setStep] = useState<Step>(1);
  // The parsed (trimmed) personal info, kept while on the reference step.
  const [customer, setCustomer] = useState<CustomerFormValues | null>(null);
  const { control, handleSubmit, setFocus } = useForm<CustomerFormInput, unknown, CustomerFormValues>({
    resolver: valibotResolver(CustomerSchema),
    defaultValues: EMPTY_CUSTOMER,
    mode: "onTouched",
  });
  const {
    control: referenceControl,
    handleSubmit: handleReferenceSubmit,
    setError: setReferenceError,
    setFocus: setReferenceFocus,
  } = useForm<ReferenceFormInput, unknown, ReferenceFormValues>({
    resolver: valibotResolver(ReferenceSchema),
    defaultValues: EMPTY_REFERENCE,
    mode: "onTouched",
  });
  const allowLeave = useDiscardGuard(control, {
    title: text.discardTitle,
    onBack: step === 2 ? () => setStep(1) : undefined,
  });
  const documentTypes = useDocumentTypes();
  const { mutateAsync: createCustomer } = useCreateCustomer();

  // Step 1 → 2: only once the personal info is valid (RHF focuses the first error).
  async function next() {
    await handleSubmit(
      (values) => {
        setCustomer(values);
        haptics.selection();
        setStep(2);
      },
      () => haptics.error(),
    )();
  }

  const save = useFormSubmit({
    handleSubmit: handleReferenceSubmit,
    setError: setReferenceError,
    fields: REFERENCE_FIELDS,
    onSubmit: async (reference) => {
      if (!customer) return;
      const { id } = await createCustomer({
        customer,
        // CUST-29: nothing typed means no reference.
        reference: isEmptyReference(reference) ? null : reference,
      });
      showToast(t.customers.toast.created);
      allowLeave();
      router.replace({ pathname: "/sales/new", params: { customerId: id } });
    },
  });

  const steps = <ActionBarSteps label={text.step(step, STEPS)} step={step} total={STEPS} />;

  return (
    <View style={styles.screen}>
      {step === 1 ? (
        <FormScreen key="customer" control={control} errorTitle={text.saveFailed}>
          <Card style={styles.card}>
            <Text variant="label" weight="bold" role="heading">
              {text.personalInfo}
            </Text>
            <FormSelect
              control={control}
              name="documentTypeId"
              label={text.documentType}
              placeholder={text.select}
              items={documentTypeItems(documentTypes.data ?? [], t)}
              loading={documentTypes.isPending}
            />
            <FormInput
              control={control}
              name="documentNumber"
              label={text.documentNumber}
              placeholder={text.documentNumberPlaceholder}
              maxLength={MAX_TEXT}
              autoCapitalize="characters"
              autoCorrect={false}
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => setFocus("firstName")}
            />
            <FormInput
              control={control}
              name="firstName"
              label={text.firstName}
              maxLength={MAX_TEXT}
              autoCapitalize="words"
              autoComplete="name-given"
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => setFocus("lastName")}
            />
            <FormInput
              control={control}
              name="lastName"
              label={text.lastName}
              maxLength={MAX_TEXT}
              autoCapitalize="words"
              autoComplete="name-family"
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => setFocus("alias")}
            />
            <FormInput
              control={control}
              name="alias"
              label={text.alias}
              maxLength={MAX_TEXT}
              autoCapitalize="words"
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => setFocus("birthDate")}
            />
            <FormDatePicker
              control={control}
              name="birthDate"
              label={text.birthDate}
              maxDate={latestBirthDate()}
              clearable
              optional
              onClose={() => setFocus("email")}
            />
            <FormInput
              control={control}
              name="email"
              label={text.email}
              placeholder={text.emailPlaceholder}
              optional
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              autoCorrect={false}
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => setFocus("phoneNumber")}
            />
            <FormInput
              control={control}
              name="phoneNumber"
              label={text.phone}
              maxLength={MAX_TEXT}
              keyboardType="phone-pad"
              autoComplete="tel"
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => setFocus("address")}
            />
            <FormInput
              control={control}
              name="address"
              label={text.address}
              placeholder={text.addressPlaceholder}
              maxLength={MAX_TEXT}
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => setFocus("neighborhood")}
            />
            <FormInput
              control={control}
              name="neighborhood"
              label={text.neighborhood}
              placeholder={text.neighborhoodPlaceholder}
              optional
              maxLength={MAX_TEXT}
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => setFocus("comments")}
            />
            <FormInput control={control} name="comments" label={text.comments} optional multiline maxLength={MAX_COMMENTS} />
          </Card>
        </FormScreen>
      ) : (
        <FormScreen key="reference" control={referenceControl} errorTitle={text.saveFailed}>
          <Card style={styles.card}>
            <Text variant="label" weight="bold" role="heading">
              {text.reference}
              <Text variant="label" color="muted">{` ${t.common.form.optional}`}</Text>
            </Text>
            <Text variant="bodySmall" color="muted">
              {text.referenceHint}
            </Text>
            <FormInput
              control={referenceControl}
              name="name"
              label={text.referenceName}
              maxLength={MAX_TEXT}
              autoCapitalize="words"
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => setReferenceFocus("phoneNumber")}
            />
            <FormInput
              control={referenceControl}
              name="phoneNumber"
              label={text.phone}
              maxLength={MAX_TEXT}
              keyboardType="phone-pad"
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => setReferenceFocus("email")}
            />
            <FormInput
              control={referenceControl}
              name="email"
              label={text.email}
              optional
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => setReferenceFocus("address")}
            />
            <FormInput
              control={referenceControl}
              name="address"
              label={text.address}
              optional
              maxLength={MAX_TEXT}
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => setReferenceFocus("comments")}
            />
            <FormInput control={referenceControl} name="comments" label={text.comments} optional multiline maxLength={MAX_COMMENTS} />
          </Card>
        </FormScreen>
      )}
      {step === 1 ? (
        <ActionBar>
          {steps}
          <Button label={text.continue} fullWidth onPress={next} />
          <ActionBarLink label={text.cancel} onPress={() => router.back()} />
        </ActionBar>
      ) : (
        <ReferenceActions steps={steps} control={referenceControl} t={t} onBack={() => setStep(1)} onSave={save} />
      )}
    </View>
  );
}

/** Its own component so only it re-renders while saving. */
function ReferenceActions({
  steps,
  control,
  t,
  onBack,
  onSave,
}: {
  steps: ReactNode;
  control: Control<ReferenceFormInput, unknown, ReferenceFormValues>;
  t: Messages;
  onBack: () => void;
  onSave: () => void;
}) {
  const text = t.customers.form;
  const { isSubmitting } = useFormState({ control });
  return (
    <ActionBar>
      {steps}
      <View style={styles.buttons}>
        <Button label={text.back} variant="secondary" flex disabled={isSubmitting} onPress={onBack} />
        <Button label={text.save} flex loading={isSubmitting} onPress={onSave} />
      </View>
      <ActionBarLink label={text.cancel} disabled={isSubmitting} onPress={() => router.back()} />
    </ActionBar>
  );
}

/** CUST-10: translated by code when known; otherwise the catalog's name. */
function documentTypeItems(types: DocumentType[], t: Messages) {
  const names: Record<string, string> = t.customers.documentTypes;
  return types.map((type) => ({ id: type.id, name: (type.code && names[type.code]) || type.name }));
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
    buttons: {
      flexDirection: "row",
      gap: theme.spacing.md,
    },
  }),
);
