import { buildAuthHeader, buildUserAgent, type CodatConfig } from "./config";
import { CodatError, errorFromException, errorFromResponse } from "./error";

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export interface RequestOptions {
  method: HttpMethod;
  path: string;
  params?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  binaryBody?: Blob | ArrayBuffer | Uint8Array;
  contentType?: string;
  accept?: string;
  signal?: AbortSignal;
}

export interface HttpResponse<T = unknown> {
  data: T;
  status: number;
  headers: Headers;
}

export interface TelemetryHooks {
  onRequest?: (m: { method: HttpMethod; url: string }) => void;
  onResponse?: (m: { method: HttpMethod; url: string; status: number; durationMs: number }) => void;
  onRetry?: (m: { attempt: number; delayMs: number; reason: string; url: string }) => void;
}

export async function request<T = unknown>(
  config: CodatConfig,
  opts: RequestOptions,
  hooks?: TelemetryHooks,
): Promise<HttpResponse<T>> {
  const url = buildUrl(config.baseUrl, opts.path, opts.params);
  const fetchImpl = config.fetch ?? globalThis.fetch;
  return executeWithRetry<T>(config, opts, url, fetchImpl, hooks, 0);
}

async function executeWithRetry<T>(
  config: CodatConfig,
  opts: RequestOptions,
  url: string,
  fetchImpl: typeof fetch,
  hooks: TelemetryHooks | undefined,
  attempt: number,
): Promise<HttpResponse<T>> {
  hooks?.onRequest?.({ method: opts.method, url });
  const startMs = Date.now();
  let response: Response;

  const init = buildInit(config, opts);

  try {
    response = await fetchImpl(url, init);
  } catch (err) {
    const codatErr = errorFromException(err);
    if (codatErr.retryable && attempt < config.maxRetries && !(opts.signal?.aborted ?? false)) {
      const delayMs = backoffDelay(config, attempt);
      hooks?.onRetry?.({ attempt: attempt + 1, delayMs, reason: codatErr.type, url });
      await sleep(delayMs, opts.signal);
      return executeWithRetry(config, opts, url, fetchImpl, hooks, attempt + 1);
    }
    throw codatErr;
  }

  const durationMs = Date.now() - startMs;
  hooks?.onResponse?.({ method: opts.method, url, status: response.status, durationMs });

  if (response.status === 429) {
    const err = await buildError(response);
    const retryMs = err.retryAfterMs ?? config.rateLimitRetryDelayMs;
    if (attempt < config.maxRetries && !(opts.signal?.aborted ?? false)) {
      hooks?.onRetry?.({ attempt: attempt + 1, delayMs: retryMs, reason: "rate_limited", url });
      await sleep(retryMs, opts.signal);
      return executeWithRetry(config, opts, url, fetchImpl, hooks, attempt + 1);
    }
    throw err;
  }

  if (response.status >= 500 && attempt < config.maxRetries && !(opts.signal?.aborted ?? false)) {
    const delayMs = backoffDelay(config, attempt);
    hooks?.onRetry?.({ attempt: attempt + 1, delayMs, reason: `http_${response.status}`, url });
    await sleep(delayMs, opts.signal);
    return executeWithRetry(config, opts, url, fetchImpl, hooks, attempt + 1);
  }

  if (!response.ok) throw await buildError(response);
  const data = await parseBody<T>(response);
  return { data, status: response.status, headers: response.headers };
}

function buildInit(config: CodatConfig, opts: RequestOptions): RequestInit {
  const headers: Record<string, string> = {
    Authorization: buildAuthHeader(config),
    "User-Agent": buildUserAgent(config),
    Accept: opts.accept ?? "application/json",
    ...config.defaultHeaders,
  };

  // body must be BodyInit | null for exactOptionalPropertyTypes
  let body: BodyInit | null = null;
  if (opts.binaryBody != null) {
    // Uint8Array<ArrayBufferLike> needs a cast to the non-generic form for BodyInit
    body =
      opts.binaryBody instanceof Uint8Array
        ? (opts.binaryBody as Uint8Array<ArrayBuffer>)
        : opts.binaryBody;
    if (opts.contentType != null) headers["Content-Type"] = opts.contentType;
  } else if (opts.body != null) {
    body = JSON.stringify(opts.body);
    headers["Content-Type"] = "application/json";
  }

  // Only attach signal when it is a concrete AbortSignal
  const init: RequestInit = { method: opts.method, headers, body };
  if (opts.signal instanceof AbortSignal) init.signal = opts.signal;
  return init;
}

function buildUrl(
  baseUrl: string,
  path: string,
  params?: Record<string, string | number | boolean | undefined>,
): string {
  const base = `${baseUrl.replace(/\/$/, "")}${path.startsWith("/") ? path : `/${path}`}`;
  if (params == null) return base;
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined) qs.set(k, String(v));
  }
  const q = qs.toString();
  return q ? `${base}?${q}` : base;
}

async function parseBody<T>(response: Response): Promise<T> {
  if (response.status === 204) return null as T;
  const ct = response.headers.get("content-type") ?? "";
  if (ct.includes("application/json")) {
    // Read as text first so the body is only consumed once.
    // Attempting response.json() then response.text() on the same body
    // throws "Body is unusable: Body has already been read".
    const text = await response.text();
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new CodatError({
        type: "json_decode_error",
        message: `Failed to parse JSON: ${text.slice(0, 200)}`,
        rawBody: text,
      });
    }
  }
  return (await response.arrayBuffer()) as unknown as T;
}

async function buildError(response: Response): Promise<CodatError> {
  let body: unknown;
  try {
    const ct = response.headers.get("content-type") ?? "";
    body = ct.includes("application/json") ? await response.json() : await response.text();
  } catch {
    body = undefined;
  }
  return errorFromResponse(response.status, body, response.headers);
}

function backoffDelay(config: CodatConfig, attempt: number): number {
  const cap = Math.min(config.retryMaxDelayMs, config.retryBaseDelayMs * 2 ** attempt);
  return Math.random() * cap;
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted === true) {
      reject(new CodatError({ type: "abort", message: "aborted during sleep" }));
      return;
    }
    const timer = setTimeout(resolve, ms);
    if (signal instanceof AbortSignal) {
      signal.addEventListener("abort", () => {
        clearTimeout(timer);
        reject(new CodatError({ type: "abort", message: "aborted during retry delay" }));
      });
    }
  });
}
