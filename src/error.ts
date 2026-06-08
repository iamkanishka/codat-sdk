export type CodatErrorType =
  | "unauthorized"
  | "payment_required"
  | "forbidden"
  | "not_found"
  | "conflict"
  | "rate_limited"
  | "bad_request"
  | "unprocessable"
  | "server_error"
  | "service_unavailable"
  | "network_error"
  | "timeout"
  | "abort"
  | "json_decode_error"
  | "unknown";

export class CodatError extends Error {
  readonly type: CodatErrorType;
  // Optional properties declared with `?` so exactOptionalPropertyTypes is satisfied.
  // We never assign `undefined` explicitly; the property simply remains absent.
  readonly statusCode?: number;
  readonly correlationId?: string;
  readonly retryAfterMs?: number;
  readonly detail?: unknown;
  readonly rawBody?: string;

  get retryable(): boolean {
    return retryableTypes.has(this.type);
  }

  constructor(params: {
    type: CodatErrorType;
    message: string;
    statusCode?: number;
    correlationId?: string;
    retryAfterMs?: number;
    detail?: unknown;
    rawBody?: string;
    cause?: unknown;
  }) {
    super(params.message, { cause: params.cause });
    this.name = "CodatError";
    this.type = params.type;
    // Only assign optional fields when the value is defined, so we never write
    // `undefined` into an optional property (exactOptionalPropertyTypes).
    if (params.statusCode !== undefined) this.statusCode = params.statusCode;
    if (params.correlationId !== undefined) this.correlationId = params.correlationId;
    if (params.retryAfterMs !== undefined) this.retryAfterMs = params.retryAfterMs;
    if (params.detail !== undefined) this.detail = params.detail;
    if (params.rawBody !== undefined) this.rawBody = params.rawBody;

    // Cross-platform: captureStackTrace is V8-only (Node.js / Chrome DevTools).
    if (
      typeof Error.captureStackTrace === "function" &&
      typeof Error.captureStackTrace !== "undefined"
    ) {
      Error.captureStackTrace(this, CodatError);
    }
  }

  override toString(): string {
    const parts = [`[CodatError:${this.type}]`];
    if (this.statusCode != null) parts.push(`HTTP ${this.statusCode}`);
    parts.push(this.message);
    if (this.correlationId != null) parts.push(`(correlation_id: ${this.correlationId})`);
    return parts.join(" ");
  }
}

const retryableTypes = new Set<CodatErrorType>([
  "rate_limited",
  "server_error",
  "service_unavailable",
  "timeout",
  "network_error",
]);

interface RawErrorBody {
  message?: string;
  error?: string;
  statusMessage?: string;
  correlationId?: string;
  correlation_id?: string;
}

export function errorFromResponse(statusCode: number, body: unknown, headers: Headers): CodatError {
  const type = typeFromStatus(statusCode);
  const raw = isRawErrorBody(body) ? body : {};
  const message = raw.message ?? raw.error ?? raw.statusMessage ?? `HTTP ${statusCode}`;
  const retryAfterMs = parseRetryAfter(headers);
  const correlationId = raw.correlationId ?? raw.correlation_id;

  // Build params without spreading `undefined` values — exactOptionalPropertyTypes compliant.
  return new CodatError({
    type,
    message,
    statusCode,
    ...(correlationId !== undefined && { correlationId }),
    ...(retryAfterMs !== undefined && { retryAfterMs }),
    ...(typeof body === "object" && body !== null && { detail: body }),
    ...(typeof body === "string" && { rawBody: body }),
  });
}

export function errorFromException(err: unknown): CodatError {
  if (err instanceof CodatError) return err;
  if (err instanceof DOMException && err.name === "AbortError") {
    return new CodatError({ type: "abort", message: "Request was aborted", cause: err });
  }
  if (err instanceof TypeError) {
    const msg = err.message.toLowerCase();
    if (msg.includes("timeout") || msg.includes("timed out")) {
      return new CodatError({ type: "timeout", message: err.message, cause: err });
    }
    return new CodatError({ type: "network_error", message: err.message, cause: err });
  }
  const message = err instanceof Error ? err.message : String(err);
  return new CodatError({ type: "unknown", message, cause: err });
}

function typeFromStatus(status: number): CodatErrorType {
  switch (status) {
    case 400:
      return "bad_request";
    case 401:
      return "unauthorized";
    case 402:
      return "payment_required";
    case 403:
      return "forbidden";
    case 404:
      return "not_found";
    case 409:
      return "conflict";
    case 422:
      return "unprocessable";
    case 429:
      return "rate_limited";
    case 503:
      return "service_unavailable";
    default:
      return status >= 500 ? "server_error" : "unknown";
  }
}

function parseRetryAfter(headers: Headers): number | undefined {
  const v = headers.get("retry-after");
  if (v == null) return undefined;
  const s = parseInt(v, 10);
  return Number.isFinite(s) ? s * 1_000 : undefined;
}

function isRawErrorBody(v: unknown): v is RawErrorBody {
  return typeof v === "object" && v !== null;
}
