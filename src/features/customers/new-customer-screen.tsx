import { valibotResolver } from "@hookform/resolvers/valibot";
import { router } from "expo-router";
import { useState, type ReactNode } from "react";
import { useForm, useFormState, type Control, type DefaultValues } from "react-hook-form";
import { StyleSheet, View } from "react-native";

import { FormScreen } from "@/components/form/form-screen";
import { useDiscardGuard } from "@/components/form/use-discard-guard";
import { useFormSubmit } from "@/components/form/use-form-submit";
import { ActionBar, ActionBarLink, ActionBarSteps, Button, Card, showToast, Text } from "@/components/ui";
import { haptics } from "@/shared/haptics";
import { useT, type Messages } from "@/shared/i18n";
import { themed } from "@/shared/theme";

import { DocumentStep } from "@/features/identity/document-step";
import { ensureIdentity, verifyIdentityFirst } from "@/features/identity/identity-gate";
import { verifiesFirst } from "@/features/identity/identity-policy";
import { verifiedFields } from "@/features/identity/identity.rules";
import type { VerifiedIdentity } from "@/features/identity/identity.types";
import { VerifiedIdentityCard } from "@/features/identity/verified-identity-card";

import { CustomerFields, documentTypeName, ReferenceFields } from "./customer-fields";
import {
  customerSchemaWithout,
  isEmptyReference,
  ReferenceSchema,
  type CustomerFormInput,
  type CustomerFormValues,
  type ReferenceFormInput,
  type ReferenceFormValues,
} from "./customer-schema";
import { useCreateCustomer, useDocumentTypes } from "./customers.queries";

/** 0: the document, only when the organization verifies new customers first (CUST-01). */
type Step = 0 | 1 | 2;

/** identity verification: the new customer after the document step (verify first). */
type Prepared = {
  /** Reserved by the server; null: a new local id. */
  customerId: string | null;
  identity: VerifiedIdentity | null;
};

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
 * reference (CUST-01..38). Saved locally in one transaction; then the new
 * loan form opens for them, replacing this screen (CUST-09). Back on a later
 * step returns to the previous one, keeping it.
 *
 * identity verification: when the organization verifies first, a document
 * step comes before (CUST-50..59); otherwise the gate runs after saving (CUST-39).
 */
export function NewCustomerScreen() {
  const t = useT();
  const text = t.customers.form;
  // identity verification: read once, so a policy refresh doesn't change the steps mid-way.
  const [withDocumentStep] = useState(verifiesFirst);
  const [step, setStep] = useState<Step>(withDocumentStep ? 0 : 1);
  const [typedDocument, setTypedDocument] = useState("");
  const [checking, setChecking] = useState(false);
  const [existingId, setExistingId] = useState<string | null>(null);
  // null: the standard flow (the gate runs after saving).
  const [prepared, setPrepared] = useState<Prepared | null>(null);
  // The parsed (trimmed) personal info, kept while on the reference step.
  const [customer, setCustomer] = useState<CustomerFormValues | null>(null);
  const identity = prepared?.identity ?? null;
  // CUST-22: fields the verified document gives are shown read only, not asked.
  const given = verifiedFields(identity);
  const { control, handleSubmit, setFocus, reset } = useForm<CustomerFormInput, unknown, CustomerFormValues>({
    resolver: valibotResolver(customerSchemaWithout(given)),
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
    onBack: step === 2 ? () => setStep(1) : step === 1 && withDocumentStep ? backToDocument : undefined,
  });
  const { mutateAsync: createCustomer } = useCreateCustomer();
  const totalSteps = withDocumentStep ? 3 : 2;

  // CUST-07: another document is looked up (and verified) again.
  function backToDocument() {
    setPrepared(null);
    setCustomer(null);
    reset(EMPTY_CUSTOMER);
    setStep(0);
  }

  // CUST-53..58
  async function lookUpDocument(documentNumber: string) {
    setTypedDocument(documentNumber);
    setChecking(true);
    // Never throws: the gate turns its own failures into "cancelled".
    const result = await verifyIdentityFirst(documentNumber);
    setChecking(false);
    switch (result.status) {
      case "existing":
        haptics.warning();
        setExistingId(result.customerId);
        return;
      case "verified":
        toPersonalInfo(documentNumber, { customerId: result.customerId, identity: result.identity });
        return;
      case "unverified":
        // Like v1, asPresale is dropped: the loan's gate decides again.
        toPersonalInfo(documentNumber, { customerId: result.customerId, identity: null });
        return;
      case "not_required":
        toPersonalInfo(documentNumber, null);
        return;
      case "blocked":
      case "cancelled":
        return; // not created; the gate already said why
    }
  }

  // CUST-56/59: the typed document and what the document gave, as the form's starting values.
  function toPersonalInfo(documentNumber: string, next: Prepared | null) {
    setPrepared(next);
    reset({ ...EMPTY_CUSTOMER, documentNumber, ...identityValues(next?.identity ?? null) });
    haptics.selection();
    setStep(1);
  }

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
        id: prepared?.customerId ?? undefined,
      });
      // identity verification (CUST-39): the customer stays whatever the result; the loan asks again if needed.
      if (!prepared) await ensureIdentity({ customerId: id, trigger: "customer_created" });
      showToast(t.customers.toast.created);
      allowLeave();
      router.replace({ pathname: "/sales/new", params: { customerId: id } });
    },
  });

  const shownStep = withDocumentStep ? step + 1 : step;
  const steps = <ActionBarSteps label={text.step(shownStep, totalSteps)} step={shownStep} total={totalSteps} />;

  if (step === 0) {
    return (
      <View style={styles.screen}>
        <DocumentStep
          defaultValue={typedDocument}
          busy={checking}
          existingId={existingId}
          steps={steps}
          onSubmit={lookUpDocument}
          onOther={() => setExistingId(null)}
          onLeave={allowLeave}
        />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      {step === 1 ? (
        <FormScreen key="customer" control={control} errorTitle={text.saveFailed}>
          {identity && <IdentityCard identity={identity} missing={given.size < 5} />}
          <Card style={styles.card}>
            <Text variant="label" weight="bold" role="heading">
              {text.personalInfo}
            </Text>
            <CustomerFields control={control} setFocus={setFocus} hidden={given} />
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
            <ReferenceFields control={referenceControl} setFocus={setReferenceFocus} />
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

/** identity verification: the form values a verified document gives (CUST-36). */
function identityValues(identity: VerifiedIdentity | null): Partial<CustomerFormInput> {
  if (!identity) return {};
  const values: Partial<CustomerFormInput> = {};
  if (identity.firstName) values.firstName = identity.firstName;
  if (identity.lastName) values.lastName = identity.lastName;
  if (identity.documentNumber) values.documentNumber = identity.documentNumber;
  if (identity.documentTypeId) values.documentTypeId = identity.documentTypeId;
  if (identity.birthDate) values.birthDate = identity.birthDate;
  return values;
}

/** identity verification: the card with the document type's name. */
function IdentityCard({ identity, missing }: { identity: VerifiedIdentity; missing: boolean }) {
  const t = useT();
  const documentTypes = useDocumentTypes();
  const type = identity.documentTypeId ? documentTypes.data?.find((item) => item.id === identity.documentTypeId) : undefined;
  return <VerifiedIdentityCard identity={identity} documentTypeLabel={type ? documentTypeName(type, t) : null} missing={missing} />;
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
