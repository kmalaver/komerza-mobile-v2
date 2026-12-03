import dayjs from "dayjs";
import * as v from "valibot";

import { getT } from "@/shared/i18n";

import type { IdentityField } from "./customers.types";

export const MAX_TEXT = 50;
export const MAX_COMMENTS = 250;
const MIN_DOCUMENT = 6;
export const MIN_AGE = 18;

/** CUST-16: digits, spaces, "+", "-" and parentheses. */
const PHONE = /^[0-9+\-\s()]+$/;
/** CUST-17 */
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Latest birth date (YYYY-MM-DD) of an adult, computed per call so it doesn't go stale overnight. */
export const latestBirthDate = () => dayjs().subtract(MIN_AGE, "year").format("YYYY-MM-DD");

/** Messages of these schemas; read when a field is validated, so they follow the app language. */
const m = () => getT().customers.validation;

const text = (max: number) => v.pipe(v.string(), v.trim(), v.maxLength(max, () => m().max(max)));
const required = (message: () => string, max = MAX_TEXT) =>
  v.pipe(v.string(), v.trim(), v.nonEmpty(message), v.maxLength(max, () => m().max(max)));
const optionalEmail = v.pipe(
  v.string(),
  v.trim(),
  v.check((input) => input === "" || EMAIL.test(input), () => m().email),
);

/** Step 1, personal info (CUST-10..20). Empty optional text stays "" (CUST-35). */
export const CustomerSchema = v.object({
  documentTypeId: v.pipe(v.string(() => m().documentTypeRequired), v.nonEmpty(() => m().documentTypeRequired)),
  documentNumber: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty(() => m().documentNumberRequired),
    v.minLength(MIN_DOCUMENT, () => m().documentNumberMin(MIN_DOCUMENT)),
    v.maxLength(MAX_TEXT, () => m().max(MAX_TEXT)),
  ),
  firstName: required(() => m().firstNameRequired),
  lastName: required(() => m().lastNameRequired),
  alias: required(() => m().aliasRequired),
  /** Optional, but a customer must be at least MIN_AGE (CUST-20). */
  birthDate: v.nullable(
    v.pipe(
      v.string(),
      v.isoDate(() => m().dateInvalid),
      v.check((input) => !dayjs(input).isAfter(latestBirthDate()), () => m().minAge(MIN_AGE)),
    ),
  ),
  email: optionalEmail,
  phoneNumber: v.pipe(required(() => m().phoneRequired), v.regex(PHONE, () => m().phoneFormat)),
  address: required(() => m().addressRequired),
  neighborhood: text(MAX_TEXT),
  comments: text(MAX_COMMENTS),
});

/**
 * Step 2, the optional reference (CUST-26): all empty means none; once any
 * field is filled, name and phone are needed.
 */
export const ReferenceSchema = v.pipe(
  v.object({
    name: text(MAX_TEXT),
    phoneNumber: v.pipe(
      text(MAX_TEXT),
      v.check((input) => input === "" || PHONE.test(input), () => m().phoneFormat),
    ),
    email: optionalEmail,
    address: text(MAX_TEXT),
    comments: text(MAX_COMMENTS),
  }),
  v.forward(
    v.partialCheck(
      [["name"], ["phoneNumber"], ["email"], ["address"], ["comments"]],
      (input) => isEmptyReference(input) || input.name !== "",
      () => m().referenceNameRequired,
    ),
    ["name"],
  ),
  v.forward(
    v.partialCheck(
      [["name"], ["phoneNumber"], ["email"], ["address"], ["comments"]],
      (input) => isEmptyReference(input) || input.phoneNumber !== "",
      () => m().phoneRequired,
    ),
    ["phoneNumber"],
  ),
);

/** Adding or editing a saved reference (CUST-80): name and phone are always needed. */
export const RequiredReferenceSchema = v.object({
  name: required(() => m().referenceNameRequired),
  phoneNumber: v.pipe(required(() => m().phoneRequired), v.regex(PHONE, () => m().phoneFormat)),
  email: optionalEmail,
  address: text(MAX_TEXT),
  comments: text(MAX_COMMENTS),
});

/**
 * The personal info schema without the rules of the fields a verified
 * document gives (CUST-22/72): they aren't shown, so they can't fail (e.g. a
 * verified name longer than the form's limit).
 */
export function customerSchemaWithout(fields: ReadonlySet<IdentityField>): typeof CustomerSchema {
  if (fields.size === 0) return CustomerSchema;
  const relaxed = Object.fromEntries(
    [...fields].map((field) => [field, field === "birthDate" ? v.nullable(v.string()) : v.string()]),
  );
  return v.object({ ...CustomerSchema.entries, ...relaxed }) as unknown as typeof CustomerSchema;
}

export type CustomerFormInput = v.InferInput<typeof CustomerSchema>;
export type CustomerFormValues = v.InferOutput<typeof CustomerSchema>;
export type ReferenceFormInput = v.InferInput<typeof ReferenceSchema>;
export type ReferenceFormValues = v.InferOutput<typeof ReferenceSchema>;

/** Nothing typed in the reference step: the customer is saved without one. */
export function isEmptyReference(reference: Record<string, string>): boolean {
  return Object.values(reference).every((value) => value.trim() === "");
}

export type RequiredReferenceInput = v.InferInput<typeof RequiredReferenceSchema>;
export type RequiredReferenceValues = v.InferOutput<typeof RequiredReferenceSchema>;
