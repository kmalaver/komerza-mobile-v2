const BASE_MS = 30_000;
const MAX_MS = 30 * 60_000;

/**
 * Wait before retry number `attempts` (1-based): exponential from 30 s, capped
 * at 30 min, half of it random so many devices coming back online together
 * don't retry in lockstep. Coming back online or to the app retries sooner
 * (see the upload worker). Pure; `random` is injectable for tests.
 */
export function nextBackoffMs(attempts: number, random: () => number = Math.random): number {
  const ceiling = Math.min(MAX_MS, BASE_MS * 2 ** Math.max(0, attempts - 1));
  return Math.round(ceiling / 2 + random() * (ceiling / 2));
}

/**
 * A response that retrying won't fix (bad file, too large…): the upload is
 * marked failed. 401 (device token; the sync connector handles unpairing),
 * 408 and 429 are temporary.
 */
export function isPermanentUploadError(status: number): boolean {
  return status >= 400 && status < 500 && status !== 401 && status !== 408 && status !== 429;
}
