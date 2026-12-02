import * as v from "valibot";

import { getT } from "@/shared/i18n";
import { PhotoSchema } from "@/shared/photos/photo";

import { MAX_LOAN_AMOUNT } from "./sales.logic";
import { PAYMENT_FREQUENCIES } from "./sales.types";

export const MAX_INSTALLMENTS = 365;
export const MAX_INTEREST = 1000;
export const MAX_COMMENTS = 500;
/** Photos per loan or application. */
export const MAX_PHOTOS = 5;

/** Messages of this schema; read when a field is validated, so they follow the app language. */
const m = () => getT().sales.validation;

/**
 * The loan form (create, edit, application). Numbers are numbers
 * (NumberInput parses them). Whether the terms allow a direct loan is a
 * separate check (`directSaleReasons`): out-of-policy terms are still valid
 * input for an application.
 */
export const SaleSchema = v.pipe(
  v.object({
    amount: v.pipe(
      v.number(() => m().amountRequired),
      v.integer(() => m().wholeNumber),
      v.minValue(1, () => m().amountMin),
      v.maxValue(MAX_LOAN_AMOUNT, () => m().amountMax),
    ),
    frequency: v.picklist(PAYMENT_FREQUENCIES, () => m().frequencyRequired),
    installments: v.pipe(
      v.number(() => m().installmentsRequired),
      v.integer(() => m().wholeNumber),
      v.minValue(1, () => m().installmentsMin),
      v.maxValue(MAX_INSTALLMENTS, () => m().installmentsMax(MAX_INSTALLMENTS)),
    ),
    interestRate: v.pipe(
      v.number(() => m().interestRequired),
      v.minValue(0, () => m().interestMin),
      v.maxValue(MAX_INTEREST, () => m().interestMax(MAX_INTEREST)),
    ),
    /** Weekday 0–6, 15 = "15th and 30th", or day of month; null = none. */
    paymentDay: v.nullable(v.number()),
    comments: v.pipe(v.string(), v.trim(), v.maxLength(MAX_COMMENTS, () => m().commentsMax(MAX_COMMENTS))),
    photos: v.pipe(v.array(PhotoSchema), v.maxLength(MAX_PHOTOS)),
  }),
  // SALE-28: never more installments than the amount.
  v.forward(
    v.partialCheck(
      [["amount"], ["installments"]],
      // Only once the amount itself is valid, so one bad field shows one error.
      (input) => input.amount < 1 || input.installments <= input.amount,
      () => m().installmentsOverAmount,
    ),
    ["installments"],
  ),
);

export type SaleFormInput = v.InferInput<typeof SaleSchema>;
export type SaleFormValues = v.InferOutput<typeof SaleSchema>;
