import { appInfo } from "@/config/app-info";
import { usePairing } from "@/features/pairing/pairing-store";
import { getLanguage } from "@/shared/i18n";

import { ApiError } from "./api-error";

/** A request that takes longer is aborted and reported as a network error. */
const DEFAULT_TIMEOUT_MS = 15_000;

type RequestOptions = {
  /** JSON body; sent with `Content-Type: application/json`. */
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined>;
  timeoutMs?: number;
  signal?: AbortSignal;
};

/** Error body of komerza-api (`kit/errs.Err`). */
type ErrorBody = { code?: string; msg?: string; details?: unknown };

/**
 * The only place that calls `fetch` for komerza-api. Adds the base URL, the
 * device token, `Accept-Language` (so server messages come back translated)
 * and a timeout; turns non-2xx responses into `ApiError`.
 *
 * Used by online-only services. Synced data never goes through here: it is
 * read from and written to the local DB, and PowerSync uploads it.
 */
async function request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
  const { body, query, timeoutMs = DEFAULT_TIMEOUT_MS, signal } = options;

  // AbortController + timer rather than AbortSignal.timeout/any, which not
  // every Hermes version has.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const onAbort = () => controller.abort();
  signal?.addEventListener("abort", onAbort);

  const headers: Record<string, string> = {
    Accept: "application/json",
    "Accept-Language": getLanguage(),
  };
  const token = usePairing.getState().token;
  // What komerza-api's DeviceAuthMiddleware reads.
  if (token) headers["X-Device-Token"] = token;
  if (body !== undefined) headers["Content-Type"] = "application/json";

  try {
    const response = await fetch(buildUrl(path, query), {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });

    if (!response.ok) throw await toApiError(response);
    if (response.status === 204) return undefined as T;
    return (await response.json()) as T;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }
}

function buildUrl(path: string, query: RequestOptions["query"]): string {
  const url = `${appInfo.apiUrl}${path}`;
  if (!query) return url;
  const params = Object.entries(query)
    .filter(([, value]) => value !== undefined)
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    .join("&");
  return params ? `${url}?${params}` : url;
}

async function toApiError(response: Response): Promise<ApiError> {
  let body: ErrorBody = {};
  try {
    body = (await response.json()) as ErrorBody;
  } catch {
    // Not JSON (proxy error page, empty body): keep the defaults.
  }
  return new ApiError(response.status, body.msg ?? response.statusText, {
    code: body.code,
    fieldErrors: toFieldErrors(body.details),
  });
}

/** `details` is free-form in the API; only a flat { field: message } map is used as field errors. */
function toFieldErrors(details: unknown): Record<string, string> {
  if (typeof details !== "object" || details === null || Array.isArray(details)) return {};
  return Object.fromEntries(
    Object.entries(details).filter((entry): entry is [string, string] => typeof entry[1] === "string"),
  );
}

export const api = {
  get: <T>(path: string, options?: Omit<RequestOptions, "body">) => request<T>("GET", path, options),
  post: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>("POST", path, { ...options, body }),
  put: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>("PUT", path, { ...options, body }),
  delete: <T>(path: string, options?: RequestOptions) => request<T>("DELETE", path, options),
};
