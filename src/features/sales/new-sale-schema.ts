import dayjs from "dayjs";
import * as v from "valibot";

import { getT } from "@/shared/i18n";

export const PAYMENT_FREQUENCIES = ["daily", "weekly", "biweekly", "monthly"] as const;
export type PaymentFrequency = (typeof PAYMENT_FREQUENCIES)[number];

export const MIN_AMOUNT = 1;
export const MAX_INSTALLMENTS = 120;

/** Messages of this schema; read when a field is validated, so they follow the app language. */
const m = () => getT().sales.validation;

/**
 * Text fields are strings and number fields are numbers (FormNumberInput does
 * the parsing). `phone` comes out as `undefined` when left empty.
 */
export const NewSaleSchema = v.object({
  customerName: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty(() => m().customerNameRequired),
    v.maxLength(80, () => m().customerNameMax(80)),
  ),
  documentNumber: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty(() => m().documentNumberRequired),
    v.regex(/^\d{5,12}$/, () => m().documentNumberFormat),
  ),
  phone: v.pipe(
    v.string(),
    v.trim(),
    v.check((input) => input === "" || /^\d{7,15}$/.test(input), () => m().phoneFormat),
    v.transform((input) => input || undefined),
  ),
  /** City id from the API; optional, so it can be cleared back to null. */
  cityId: v.nullish(v.number()),
  amount: v.pipe(
    v.number(() => m().amountRequired),
    v.integer(() => m().wholeNumber),
    v.minValue(MIN_AMOUNT, () => m().amountMin),
  ),
  installments: v.pipe(
    v.number(() => m().installmentsRequired),
    v.integer(() => m().wholeNumber),
    v.minValue(1, () => m().installmentsMin),
    v.maxValue(MAX_INSTALLMENTS, () => m().installmentsMax(MAX_INSTALLMENTS)),
  ),
  frequency: v.picklist(PAYMENT_FREQUENCIES, () => m().frequencyRequired),
  /** "YYYY-MM-DD"; the picker already blocks past days, this guards the payload. */
  firstPaymentDate: v.pipe(
    v.string(),
    v.nonEmpty(() => m().firstPaymentDateRequired),
    v.isoDate(() => m().firstPaymentDateInvalid),
    v.check(
      (input) => !dayjs(input).isBefore(dayjs(), "day"),
      () => m().firstPaymentDatePast,
    ),
  ),
});

export type NewSale = v.InferOutput<typeof NewSaleSchema>;
