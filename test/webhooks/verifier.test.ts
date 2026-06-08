import { describe, expect, it } from "vitest";
import { WebhookVerificationError, verify, verifyOrThrow } from "../../src/webhooks/verifier";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

async function makeSecret(): Promise<{ secret: string; key: CryptoKey }> {
  const key = await crypto.subtle.generateKey({ name: "HMAC", hash: "SHA-256" }, true, [
    "sign",
    "verify",
  ]);
  const rawBytes = await crypto.subtle.exportKey("raw", key);
  const secret = `whsec_${btoa(String.fromCharCode(...new Uint8Array(rawBytes)))}`;
  return { secret, key };
}

async function sign(
  key: CryptoKey,
  msgId: string,
  timestamp: number,
  body: string,
): Promise<string> {
  const data = new TextEncoder().encode(`${msgId}.${timestamp}.${body}`);
  const sig = await crypto.subtle.sign("HMAC", key, data);
  return btoa(String.fromCharCode(...new Uint8Array(sig)));
}

async function buildHeaders(
  key: CryptoKey,
  body: string,
  opts: {
    msgId?: string;
    timestamp?: number;
    extraSig?: string;
  } = {},
): Promise<Headers> {
  const msgId = opts.msgId ?? `msg_${Math.random().toString(36).slice(2)}`;
  const timestamp = opts.timestamp ?? Math.floor(Date.now() / 1_000);
  const sig = await sign(key, msgId, timestamp, body);
  const sigHeader = opts.extraSig != null ? `v1,${opts.extraSig} v1,${sig}` : `v1,${sig}`;

  const headers = new Headers();
  headers.set("svix-id", msgId);
  headers.set("svix-timestamp", String(timestamp));
  headers.set("svix-signature", sigHeader);
  return headers;
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("verify()", () => {
  describe("success cases", () => {
    it("returns { ok: true } for a valid signed payload", async () => {
      const { secret, key } = await makeSecret();
      const body = `{"eventType":"invoices.write.successful","companyId":"co-1"}`;
      const headers = await buildHeaders(key, body);
      const result = await verify(secret, body, headers);
      expect(result.ok).toBe(true);
    });

    it("accepts headers as a plain object", async () => {
      const { secret, key } = await makeSecret();
      const body = `{"eventType":"test"}`;
      const headers = await buildHeaders(key, body);
      const plain: Record<string, string> = {};
      headers.forEach((v, k) => {
        plain[k] = v;
      });
      const result = await verify(secret, body, plain);
      expect(result.ok).toBe(true);
    });

    it("accepts payload as Uint8Array", async () => {
      const { secret, key } = await makeSecret();
      const body = `{"eventType":"test"}`;
      const headers = await buildHeaders(key, body);
      const result = await verify(secret, new TextEncoder().encode(body), headers);
      expect(result.ok).toBe(true);
    });

    it("accepts timestamp within the tolerance window", async () => {
      const { secret, key } = await makeSecret();
      const body = `{"eventType":"test"}`;
      const now = Math.floor(Date.now() / 1_000);
      const headers = await buildHeaders(key, body, { timestamp: now - 240 });
      const result = await verify(secret, body, headers, {
        toleranceSeconds: 300,
        nowSeconds: now,
      });
      expect(result.ok).toBe(true);
    });

    it("accepts multiple signatures for key rotation", async () => {
      const { secret, key } = await makeSecret();
      const { key: oldKey } = await makeSecret();
      const body = `{"eventType":"test"}`;
      const msgId = "msg_rotation";
      const timestamp = Math.floor(Date.now() / 1_000);
      const oldSig = await sign(oldKey, msgId, timestamp, body);
      const headers = await buildHeaders(key, body, { msgId, timestamp, extraSig: oldSig });
      const result = await verify(secret, body, headers);
      expect(result.ok).toBe(true);
    });

    it("accepts webhook-id / webhook-timestamp / webhook-signature alternate headers", async () => {
      const { secret, key } = await makeSecret();
      const body = `{"eventType":"test"}`;
      const msgId = "msg_alt";
      const timestamp = Math.floor(Date.now() / 1_000);
      const sig = await sign(key, msgId, timestamp, body);
      const headers = new Headers({
        "webhook-id": msgId,
        "webhook-timestamp": String(timestamp),
        "webhook-signature": `v1,${sig}`,
      });
      const result = await verify(secret, body, headers);
      expect(result.ok).toBe(true);
    });
  });

  describe("failure cases", () => {
    it("returns { ok: false, reason: 'missing_headers' } when headers absent", async () => {
      const { secret } = await makeSecret();
      const result = await verify(secret, "{}", new Headers());
      expect(result.ok).toBe(false);
      expect((result as { ok: false; reason: string }).reason).toBe("missing_headers");
    });

    it("returns invalid_signature for wrong secret", async () => {
      const { key } = await makeSecret();
      const { secret: wrongSecret } = await makeSecret();
      const body = `{"eventType":"test"}`;
      const headers = await buildHeaders(key, body);
      const result = await verify(wrongSecret, body, headers);
      expect(result.ok).toBe(false);
      expect((result as { ok: false; reason: string }).reason).toBe("invalid_signature");
    });

    it("returns invalid_signature for tampered body", async () => {
      const { secret, key } = await makeSecret();
      const original = `{"amount":100}`;
      const tampered = `{"amount":9999}`;
      const headers = await buildHeaders(key, original);
      const result = await verify(secret, tampered, headers);
      expect(result.ok).toBe(false);
    });

    it("returns expired for old timestamp", async () => {
      const { secret, key } = await makeSecret();
      const body = `{"eventType":"test"}`;
      const staleTime = Math.floor(Date.now() / 1_000) - 600;
      const headers = await buildHeaders(key, body, { timestamp: staleTime });
      const result = await verify(secret, body, headers);
      expect(result.ok).toBe(false);
      expect((result as { ok: false; reason: string }).reason).toBe("expired");
    });

    it("returns expired for future timestamp beyond tolerance", async () => {
      const { secret, key } = await makeSecret();
      const body = `{"eventType":"test"}`;
      const future = Math.floor(Date.now() / 1_000) + 600;
      const headers = await buildHeaders(key, body, { timestamp: future });
      const result = await verify(secret, body, headers);
      expect(result.ok).toBe(false);
      expect((result as { ok: false; reason: string }).reason).toBe("expired");
    });

    it("respects custom toleranceSeconds", async () => {
      const { secret, key } = await makeSecret();
      const body = `{"eventType":"test"}`;
      const now = Math.floor(Date.now() / 1_000);
      const headers = await buildHeaders(key, body, { timestamp: now - 90 });

      const strict = await verify(secret, body, headers, { toleranceSeconds: 60, nowSeconds: now });
      const lenient = await verify(secret, body, headers, {
        toleranceSeconds: 120,
        nowSeconds: now,
      });

      expect(strict.ok).toBe(false);
      expect(lenient.ok).toBe(true);
    });
  });
});

describe("verifyOrThrow()", () => {
  it("resolves silently on valid payload", async () => {
    const { secret, key } = await makeSecret();
    const body = `{"eventType":"test"}`;
    const headers = await buildHeaders(key, body);
    await expect(verifyOrThrow(secret, body, headers)).resolves.toBeUndefined();
  });

  it("throws WebhookVerificationError on invalid signature", async () => {
    const { key } = await makeSecret();
    const { secret: wrong } = await makeSecret();
    const body = `{"eventType":"test"}`;
    const headers = await buildHeaders(key, body);

    await expect(verifyOrThrow(wrong, body, headers)).rejects.toThrow(WebhookVerificationError);
  });

  it("thrown error has correct reason field", async () => {
    const { secret } = await makeSecret();
    let err: WebhookVerificationError | undefined;
    try {
      await verifyOrThrow(secret, "{}", new Headers());
    } catch (e) {
      if (e instanceof WebhookVerificationError) err = e;
      else throw e;
    }
    expect(err?.reason).toBe("missing_headers");
    expect(err?.name).toBe("WebhookVerificationError");
  });
});
