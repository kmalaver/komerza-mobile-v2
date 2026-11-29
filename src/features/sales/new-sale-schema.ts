import dayjs from "dayjs";
import * as v from "valibot";

export const PAYMENT_FREQUENCIES = ["daily", "weekly", "biweekly", "monthly"] as const;
export type PaymentFrequency = (typeof PAYMENT_FREQUENCIES)[number];

export const PAYMENT_FREQUENCY_LABELS: Record<PaymentFrequency, string> = {
  daily: "Daily",
  weekly: "Weekly",
  biweekly: "Every two weeks",
  monthly: "Monthly",
};

export const MIN_AMOUNT = 1;
export const MAX_INSTALLMENTS = 120;

/**
 * Text fields are strings and number fields are numbers (FormNumberInput does
 * the parsing). `phone` comes out as `undefined` when left empty.
 */
export const NewSaleSchema = v.object({
  customerName: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("Enter the customer's name."),
    v.maxLength(80, "Use 80 characters or fewer."),
  ),
  documentNumber: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("Enter the document number."),
    v.regex(/^\d{5,12}$/, "Use 5 to 12 digits, without dots or spaces."),
  ),
  phone: v.pipe(
    v.string(),
    v.trim(),
    v.check((input) => input === "" || /^\d{7,15}$/.test(input), "Use 7 to 15 digits."),
    v.transform((input) => input || undefined),
  ),
  /** City id from the API; optional, so it can be cleared back to null. */
  cityId: v.nullish(v.number()),
  amount: v.pipe(
    v.number("Enter the amount."),
    v.integer("Use whole numbers only."),
    v.minValue(MIN_AMOUNT, "The amount must be greater than 0."),
  ),
  installments: v.pipe(
    v.number("Enter the number of installments."),
    v.integer("Use whole numbers only."),
    v.minValue(1, "At least 1 installment."),
    v.maxValue(MAX_INSTALLMENTS, `At most ${MAX_INSTALLMENTS} installments.`),
  ),
  frequency: v.picklist(PAYMENT_FREQUENCIES, "Choose how often the customer pays."),
  /** "YYYY-MM-DD"; the picker already blocks past days, this guards the payload. */
  firstPaymentDate: v.pipe(
    v.string(),
    v.nonEmpty("Choose the first payment date."),
    v.isoDate("Choose a valid date."),
    v.check(
      (input) => !dayjs(input).isBefore(dayjs(), "day"),
      "The first payment can't be in the past.",
    ),
  ),
});

export type NewSale = v.InferOutput<typeof NewSaleSchema>;
