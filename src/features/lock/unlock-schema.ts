import * as v from "valibot";

import { getT } from "@/shared/i18n";

export const PASSWORD_LENGTH = 4;

const m = () => getT().access.password;

export const UnlockSchema = v.object({
  password: v.pipe(
    v.string(),
    v.nonEmpty(() => m().required),
    v.regex(/^\d{4}$/, () => m().length),
  ),
});

export type UnlockInput = v.InferInput<typeof UnlockSchema>;
export type UnlockOutput = v.InferOutput<typeof UnlockSchema>;
