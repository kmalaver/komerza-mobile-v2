/** Fake latency for dummy implementations. Delete with the last one. */
export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
