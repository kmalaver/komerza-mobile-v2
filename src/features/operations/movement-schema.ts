import * as v from "valibot";

import { getT } from "@/shared/i18n";
import { PhotoSchema } from "@/shared/photos/photo";

/** One limit for the form and the data layer (legacy had 99,999,999 and 999,999,999). */
export const MAX_AMOUNT = 999_999_999;
export const MAX_COMMENTS = 250;
/** Photos per movement. */
export const MAX_PHOTOS = 5;

/** Messages of this schema; read when a field is validated, so they follow the app language. */
const m = () => getT().operations.validation;

export const MovementSchema = v.object({
  movementTypeId: v.pipe(
    v.string(() => m().descriptionRequired),
    v.nonEmpty(() => m().descriptionRequired),
  ),
  amount: v.pipe(
    v.number(() => m().amountRequired),
    v.integer(() => m().wholeNumber),
    v.minValue(1, () => m().amountRequired),
    v.maxValue(MAX_AMOUNT, () => m().amountMax),
  ),
  comments: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty(() => m().commentsRequired),
    v.maxLength(MAX_COMMENTS, () => m().commentsMax(MAX_COMMENTS)),
  ),
  photos: v.pipe(v.array(PhotoSchema), v.maxLength(MAX_PHOTOS)),
});

export type MovementFormInput = v.InferInput<typeof MovementSchema>;
export type MovementFormValues = v.InferOutput<typeof MovementSchema>;
