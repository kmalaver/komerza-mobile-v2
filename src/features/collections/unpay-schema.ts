import * as v from "valibot";

import { getT } from "@/shared/i18n";

export const MAX_COMMENTS = 500;

const m = () => getT().collections.unpayValidation;

/** COLL-53: a reason is required; comments are optional. */
export const UnpaymentSchema = v.object({
  reasonId: v.pipe(
    v.string(() => m().reasonRequired),
    v.nonEmpty(() => m().reasonRequired),
  ),
  comments: v.pipe(v.string(), v.trim(), v.maxLength(MAX_COMMENTS, () => m().commentsMax(MAX_COMMENTS))),
});

export type UnpaymentFormInput = v.InferInput<typeof UnpaymentSchema>;
export type UnpaymentFormValues = v.InferOutput<typeof UnpaymentSchema>;
