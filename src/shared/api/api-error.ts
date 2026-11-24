/**
 * Thrown by API calls for a response that isn't 2xx. For 4xx, `message` is
 * meant for the user; `fieldErrors` maps payload keys to messages (e.g. a
 * document number that already exists) so forms can show them on the field.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly fieldErrors: Readonly<Record<string, string>>;

  constructor(status: number, message: string, fieldErrors: Record<string, string> = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

/** The request never got a response: offline, DNS failure, or a timeout/abort. */
export function isNetworkError(error: unknown) {
  if (!(error instanceof Error)) return false;
  if (error.name === "AbortError" || error.name === "TimeoutError") return true;
  // What fetch rejects with on React Native ("Network request failed") and on web.
  return error instanceof TypeError && /network request failed|failed to fetch/i.test(error.message);
}
