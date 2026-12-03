import type { Control, UseFormSetFocus } from "react-hook-form";

import { FormDatePicker } from "@/components/form/form-date-picker";
import { FormInput } from "@/components/form/form-input";
import { FormSelect } from "@/components/form/form-select";
import { useT, type Messages } from "@/shared/i18n";

import {
  latestBirthDate,
  MAX_COMMENTS,
  MAX_TEXT,
  type CustomerFormInput,
  type CustomerFormValues,
  type ReferenceFormInput,
  type ReferenceFormValues,
} from "./customer-schema";
import { useDocumentTypes } from "./customers.queries";
import type { DocumentType, IdentityField } from "./customers.types";

/** CUST-10: translated by code when known; otherwise the catalog's name. */
export function documentTypeName(type: Pick<DocumentType, "code" | "name">, t: Messages): string {
  const names: Record<string, string> = t.customers.documentTypes;
  return (type.code && names[type.code]) || type.name;
}

/**
 * The personal info fields, shared by "new client" and "edit client"
 * (CUST-10..20). `hidden`: fields a verified document gives (CUST-22/72).
 */
export function CustomerFields({
  control,
  setFocus,
  hidden,
}: {
  control: Control<CustomerFormInput, unknown, CustomerFormValues>;
  setFocus: UseFormSetFocus<CustomerFormInput>;
  hidden?: ReadonlySet<IdentityField>;
}) {
  const t = useT();
  const text = t.customers.form;
  const documentTypes = useDocumentTypes();
  return (
    <>
      {!hidden?.has("documentTypeId") && (
        <FormSelect
          control={control}
          name="documentTypeId"
          label={text.documentType}
          placeholder={text.select}
          items={(documentTypes.data ?? []).map((type) => ({ id: type.id, name: documentTypeName(type, t) }))}
          loading={documentTypes.isPending}
        />
      )}
      {!hidden?.has("documentNumber") && (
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
      )}
      {!hidden?.has("firstName") && (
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
      )}
      {!hidden?.has("lastName") && (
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
      )}
      <FormInput
        control={control}
        name="alias"
        label={text.alias}
        maxLength={MAX_TEXT}
        autoCapitalize="words"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => setFocus(hidden?.has("birthDate") ? "email" : "birthDate")}
      />
      {!hidden?.has("birthDate") && (
        <FormDatePicker
          control={control}
          name="birthDate"
          label={text.birthDate}
          maxDate={latestBirthDate()}
          clearable
          optional
          onClose={() => setFocus("email")}
        />
      )}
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
    </>
  );
}

/** The reference fields, shared by "new client", "add reference" and "edit reference". */
export function ReferenceFields({
  control,
  setFocus,
}: {
  control: Control<ReferenceFormInput, unknown, ReferenceFormValues>;
  setFocus: UseFormSetFocus<ReferenceFormInput>;
}) {
  const text = useT().customers.form;
  return (
    <>
      <FormInput
        control={control}
        name="name"
        label={text.referenceName}
        maxLength={MAX_TEXT}
        autoCapitalize="words"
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
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => setFocus("email")}
      />
      <FormInput
        control={control}
        name="email"
        label={text.email}
        optional
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => setFocus("address")}
      />
      <FormInput
        control={control}
        name="address"
        label={text.address}
        optional
        maxLength={MAX_TEXT}
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => setFocus("comments")}
      />
      <FormInput control={control} name="comments" label={text.comments} optional multiline maxLength={MAX_COMMENTS} />
    </>
  );
}
