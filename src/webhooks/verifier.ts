/**
 * Verifies Codat webhook signatures using the Svix HMAC-SHA256 standard.
 * Uses the Web Crypto API — works in Node.js 18+, browsers, Deno, and Bun.
 */

export type VerifyResult = { ok: true } | { ok: false; reason: VerifyFailureReason };

export type VerifyFailureReason =
  | "missing_headers"
  | "invalid_timestamp"
  | "expired"
  | "invalid_signature"
  | "invalid_secret";

export class WebhookVerificationError extends Error {
  readonly reason: VerifyFailureReason;

  constructor(reason: VerifyFailureReason, message: string) {
    super(message);
    this.name = "WebhookVerificationError";
    this.reason = reason;
  }
}

export interface VerifyOptions {
  /** Maximum age of a webhook in seconds. Default: 300 (5 min). */
  toleranceSeconds?: number;
  /** Override "now" for testing (Unix seconds). */
  nowSeconds?: number;
}

// ---------------------------------------------------------------------------
// Main entry points
// ---------------------------------------------------------------------------

/**
 * Verifies a Codat webhook payload against its Svix signature headers.
 * Returns `{ ok: true }` on success or `{ ok: false, reason }` on failure.
 *
 * @example
 * ```ts
 * const result = await verify(secret, rawBody, headers);
 * if (!result.ok) {
 *   return Response.json({ error: result.reason }, { status: 401 });
 * }
 * ```
 */
export async function verify(
  secret: string,
  rawBody: string | Uint8Array,
  headers: Headers | Record<string, string>,
  opts: VerifyOptions = {},
): Promise<VerifyResult> {
  try {
    await verifyOrThrow(secret, rawBody, headers, opts);
    return { ok: true };
  } catch (err) {
    if (err instanceof WebhookVerificationError) {
      return { ok: false, reason: err.reason };
    }
    return { ok: false, reason: "invalid_signature" };
  }
}

/**
 * Like `verify()` but throws `WebhookVerificationError` on failure.
 */
export async function verifyOrThrow(
  secret: string,
  rawBody: string | Uint8Array,
  headers: Headers | Record<string, string>,
  opts: VerifyOptions = {},
): Promise<void> {
  const { toleranceSeconds = 300, nowSeconds = unixSeconds() } = opts;

  const key = await decodeSecret(secret);
  const { msgId, timestamp, signatures } = extractHeaders(headers);

  checkFreshness(timestamp, nowSeconds, toleranceSeconds);

  const bodyStr = typeof rawBody === "string" ? rawBody : new TextDecoder().decode(rawBody);
  const signedContent = `${msgId}.${timestamp}.${bodyStr}`;
  const expected = await hmacSha256(key, signedContent);

  const matched = signatures.some((sig) => constantTimeEqual(sig, expected));
  if (!matched) {
    throw new WebhookVerificationError(
      "invalid_signature",
      "Webhook signature verification failed",
    );
  }
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

async function decodeSecret(secret: string): Promise<CryptoKey> {
  const raw = secret.startsWith("whsec_")
    ? base64Decode(secret.slice("whsec_".length))
    : base64Decode(secret);

  try {
    return await crypto.subtle.importKey("raw", raw, { name: "HMAC", hash: "SHA-256" }, false, [
      "sign",
      "verify",
    ]);
  } catch {
    throw new WebhookVerificationError("invalid_secret", "Failed to import webhook secret");
  }
}

interface ExtractedHeaders {
  msgId: string;
  timestamp: string;
  signatures: ArrayBuffer[];
}

function extractHeaders(headers: Headers | Record<string, string>): ExtractedHeaders {
  const get = (key: string): string | null => {
    if (headers instanceof Headers) return headers.get(key);
    const value = Object.entries(headers).find(([k]) => k.toLowerCase() === key.toLowerCase());
    return value?.[1] ?? null;
  };

  const msgId = get("svix-id") ?? get("webhook-id");
  const timestampStr = get("svix-timestamp") ?? get("webhook-timestamp");
  const sigHeader = get("svix-signature") ?? get("webhook-signature");

  if (msgId === null || timestampStr === null || sigHeader === null) {
    throw new WebhookVerificationError(
      "missing_headers",
      "Missing required Svix signature headers: svix-id, svix-timestamp, svix-signature",
    );
  }

  if (!/^\d+$/.test(timestampStr)) {
    throw new WebhookVerificationError(
      "invalid_timestamp",
      "svix-timestamp is not a valid integer",
    );
  }

  const signatures = sigHeader.split(" ").flatMap((part) => {
    const [version, encoded] = part.split(",");
    if (version !== "v1" || encoded == null) return [];
    try {
      return [base64Decode(encoded)];
    } catch {
      return [];
    }
  });

  if (signatures.length === 0) {
    throw new WebhookVerificationError(
      "invalid_signature",
      "No valid v1 signatures found in svix-signature header",
    );
  }

  return { msgId, timestamp: timestampStr, signatures };
}

function checkFreshness(timestampStr: string, nowSeconds: number, toleranceSeconds: number): void {
  const ts = parseInt(timestampStr, 10);
  if (Math.abs(nowSeconds - ts) > toleranceSeconds) {
    throw new WebhookVerificationError(
      "expired",
      `Webhook timestamp is outside the ${toleranceSeconds}s tolerance window`,
    );
  }
}

async function hmacSha256(key: CryptoKey, message: string): Promise<ArrayBuffer> {
  const data = new TextEncoder().encode(message);
  return crypto.subtle.sign("HMAC", key, data);
}

function constantTimeEqual(a: ArrayBuffer, b: ArrayBuffer): boolean {
  if (a.byteLength !== b.byteLength) return false;
  const viewA = new Uint8Array(a);
  const viewB = new Uint8Array(b);
  let diff = 0;
  for (let i = 0; i < viewA.length; i++) {
    diff |= (viewA[i] ?? 0) ^ (viewB[i] ?? 0);
  }
  return diff === 0;
}

function base64Decode(encoded: string): ArrayBuffer {
  const binary = atob(encoded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

function unixSeconds(): number {
  return Math.floor(Date.now() / 1_000);
}
