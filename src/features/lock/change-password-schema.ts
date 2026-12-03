import * as v from "valibot";

import { getT } from "@/shared/i18n";

const m = () => getT().settings.changePassword;

/** AUTH-15/20: exactly 4 digits, the same rule as unlock. */
function password(required: () => string) {
  return v.pipe(v.string(), v.nonEmpty(required), v.regex(/^\d{4}$/, () => m().length));
}

/** Step 1: the current password, checked locally on submit (AUTH-18). */
export const CurrentPasswordSchema = v.object({
  current: password(() => m().currentRequired),
});

/** Step 2: the new password twice (AUTH-20/21), different from the verified current one (AUTH-22). */
export function newPasswordSchema(current: string) {
  return v.pipe(
    v.object({
      password: v.pipe(
        password(() => m().newRequired),
        v.check((value) => value !== current, () => m().sameAsCurrent),
      ),
      confirm: password(() => m().confirmRequired),
    }),
    v.forward(
      v.partialCheck(
        [["password"], ["confirm"]],
        (input) => input.password === input.confirm,
        () => m().mismatch,
      ),
      ["confirm"],
    ),
  );
}

export type CurrentPasswordInput = v.InferInput<typeof CurrentPasswordSchema>;
export type NewPasswordInput = v.InferInput<ReturnType<typeof newPasswordSchema>>;
