/** What the pairing screen's button does at each step of the registration. */
export type PairAction = "wait" | "retryRegister" | "validate";

/**
 * - wait: the code isn't ready or the registration is in flight (or paused offline).
 * - retryRegister: the registration failed after its automatic retries.
 * - validate: registered; checks now whether the web app accepted it.
 */
export function getPairAction(registration: { isError: boolean; isSuccess: boolean }): PairAction {
  if (registration.isSuccess) return "validate";
  if (registration.isError) return "retryRegister";
  return "wait";
}
