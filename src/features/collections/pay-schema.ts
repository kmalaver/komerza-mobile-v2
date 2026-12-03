import * as v from "valibot";

import { getT } from "@/shared/i18n";
import { PhotoSchema } from "@/shared/photos/photo";

import { PAYMENT_METHODS, PAYMENT_MODES } from "./collections.logic";

/** Photos per payment. */
export const MAX_PHOTOS = 5;

const m = () => getT().collections;

/**
 * The pay form. Built per loan: "Otro valor" can't exceed what's allowed
 * (COLL-31). Whether the amount needs an approval code depends on the unit,
 * so it's checked at submit, not here.
 */
export function createPaymentSchema(allowed: number) {
  return v.pipe(
    v.object({
      mode: v.picklist(PAYMENT_MODES),
      installments: v.pipe(v.number(), v.integer(), v.minValue(1)),
      /** Only read in "other" mode. */
      otherAmount: v.optional(v.number()),
      method: v.picklist(PAYMENT_METHODS),
      approvalKey: v.pipe(v.string(), v.trim()),
      photos: v.pipe(v.array(PhotoSchema), v.maxLength(MAX_PHOTOS)),
    }),
    v.forward(
      v.partialCheck(
        [["mode"], ["otherAmount"]],
        (input) => input.mode !== "other" || input.otherAmount !== undefined,
        () => m().validation.amountRequired,
      ),
      ["otherAmount"],
    ),
    v.forward(
      v.partialCheck(
        [["mode"], ["otherAmount"]],
        (input) => input.mode !== "other" || input.otherAmount === undefined || Number.isInteger(input.otherAmount),
        () => m().validation.wholeNumber,
      ),
      ["otherAmount"],
    ),
    v.forward(
      v.partialCheck(
        [["mode"], ["otherAmount"]],
        (input) => input.mode !== "other" || input.otherAmount === undefined || input.otherAmount >= 1,
        () => m().errors.amountMin,
      ),
      ["otherAmount"],
    ),
    v.forward(
      v.partialCheck(
        [["mode"], ["otherAmount"]],
        (input) => input.mode !== "other" || input.otherAmount === undefined || input.otherAmount <= allowed,
        () => m().errors.amountMax,
      ),
      ["otherAmount"],
    ),
  );
}

export type PaymentFormInput = v.InferInput<ReturnType<typeof createPaymentSchema>>;
export type PaymentFormValues = v.InferOutput<ReturnType<typeof createPaymentSchema>>;
