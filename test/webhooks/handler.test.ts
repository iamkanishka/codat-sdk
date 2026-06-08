import { describe, expect, it, vi } from "vitest";
import type { WebhookPayload } from "../../src/types";
import type { WebhookMetadata } from "../../src/webhooks/handler";
import { WebhookHandler, createFetchHandler } from "../../src/webhooks/handler";
import { WebhookVerificationError } from "../../src/webhooks/verifier";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

async function makeSecretAndHeaders(body: string): Promise<{ secret: string; headers: Headers }> {
  const key = await crypto.subtle.generateKey({ name: "HMAC", hash: "SHA-256" }, true, [
    "sign",
    "verify",
  ]);
  const rawBytes = await crypto.subtle.exportKey("raw", key);
  const secret = `whsec_${btoa(String.fromCharCode(...new Uint8Array(rawBytes)))}`;
  const msgId = `msg_${Math.random().toString(36).slice(2)}`;
  const timestamp = Math.floor(Date.now() / 1_000);

  const data = new TextEncoder().encode(`${msgId}.${timestamp}.${body}`);
  const sig = await crypto.subtle.sign("HMAC", key, data);
  const sigB64 = btoa(String.fromCharCode(...new Uint8Array(sig)));

  const headers = new Headers({
    "svix-id": msgId,
    "svix-timestamp": String(timestamp),
    "svix-signature": `v1,${sigB64}`,
  });

  return { secret, headers };
}

function makePayload(eventType: string, extra: Record<string, unknown> = {}): string {
  return JSON.stringify({
    id: "evt-1",
    eventType,
    generatedDate: "2024-01-01T00:00:00Z",
    companyId: "co-1",
    ...extra,
  });
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("WebhookHandler", () => {
  describe("on() — exact string routing", () => {
    it("dispatches to matching handler", async () => {
      const body = makePayload("invoices.write.successful");
      const { secret, headers } = await makeSecretAndHeaders(body);
      const handler = new WebhookHandler({ secret });

      const mockFn = vi.fn();
      handler.on("invoices.write.successful", mockFn);

      await handler.handle(body, headers);
      expect(mockFn).toHaveBeenCalledOnce();
      expect(mockFn.mock.calls[0]?.[0]).toMatchObject({ eventType: "invoices.write.successful" });
    });

    it("does not dispatch to non-matching handler", async () => {
      const body = makePayload("bills.write.successful");
      const { secret, headers } = await makeSecretAndHeaders(body);
      const handler = new WebhookHandler({ secret });

      const invoiceHandler = vi.fn();
      const billHandler = vi.fn();
      handler.on("invoices.write.successful", invoiceHandler);
      handler.on("bills.write.successful", billHandler);

      await handler.handle(body, headers);
      expect(invoiceHandler).not.toHaveBeenCalled();
      expect(billHandler).toHaveBeenCalledOnce();
    });
  });

  describe("on() — array of patterns", () => {
    it("dispatches when event matches any string in array", async () => {
      const body = makePayload("bills.write.unsuccessful");
      const { secret, headers } = await makeSecretAndHeaders(body);
      const handler = new WebhookHandler({ secret });

      const mockFn = vi.fn();
      handler.on(["bills.write.successful", "bills.write.unsuccessful"], mockFn);

      await handler.handle(body, headers);
      expect(mockFn).toHaveBeenCalledOnce();
    });
  });

  describe("on() — regex routing", () => {
    it("dispatches to regex-matching handler", async () => {
      const body = makePayload("client.rateLimit.reached");
      const { secret, headers } = await makeSecretAndHeaders(body);
      const handler = new WebhookHandler({ secret });

      const mockFn = vi.fn();
      handler.on(/^client\.rateLimit\./, mockFn);

      await handler.handle(body, headers);
      expect(mockFn).toHaveBeenCalledOnce();
    });

    it("does not dispatch to non-matching regex", async () => {
      const body = makePayload("invoices.write.successful");
      const { secret, headers } = await makeSecretAndHeaders(body);
      const handler = new WebhookHandler({ secret });

      const rateLimitFn = vi.fn();
      handler.on(/^client\.rateLimit\./, rateLimitFn);

      await handler.handle(body, headers);
      expect(rateLimitFn).not.toHaveBeenCalled();
    });
  });

  describe("on() — catch-all string '*'", () => {
    it("dispatches all events to catch-all handler", async () => {
      const body = makePayload("some.arbitrary.event");
      const { secret, headers } = await makeSecretAndHeaders(body);
      const handler = new WebhookHandler({ secret });

      const mockFn = vi.fn();
      handler.on("*", mockFn);

      await handler.handle(body, headers);
      expect(mockFn).toHaveBeenCalledOnce();
    });
  });

  describe("on() — predicate function routing", () => {
    it("dispatches when predicate returns true", async () => {
      const body = makePayload("expenses.sync.successful");
      const { secret, headers } = await makeSecretAndHeaders(body);
      const handler = new WebhookHandler({ secret });

      const mockFn = vi.fn();
      handler.on((e) => e.startsWith("expenses."), mockFn);

      await handler.handle(body, headers);
      expect(mockFn).toHaveBeenCalledOnce();
    });
  });

  describe("onUnmatched()", () => {
    it("invokes fallback when no routes match", async () => {
      const body = makePayload("data.sync.complete");
      const { secret, headers } = await makeSecretAndHeaders(body);
      const handler = new WebhookHandler({ secret });

      const invoiceFn = vi.fn();
      const fallback = vi.fn();
      handler.on("invoices.write.successful", invoiceFn);
      handler.onUnmatched(fallback);

      await handler.handle(body, headers);
      expect(invoiceFn).not.toHaveBeenCalled();
      expect(fallback).toHaveBeenCalledOnce();
    });

    it("does not invoke fallback when a route matches", async () => {
      const body = makePayload("invoices.write.successful");
      const { secret, headers } = await makeSecretAndHeaders(body);
      const handler = new WebhookHandler({ secret });

      const fn = vi.fn();
      const fallback = vi.fn();
      handler.on("invoices.write.successful", fn);
      handler.onUnmatched(fallback);

      await handler.handle(body, headers);
      expect(fn).toHaveBeenCalledOnce();
      expect(fallback).not.toHaveBeenCalled();
    });
  });

  describe("handle() — metadata", () => {
    it("passes correct metadata to handler", async () => {
      const body = makePayload("invoices.write.successful", { companyId: "co-123" });
      const { secret, headers } = await makeSecretAndHeaders(body);
      const handler = new WebhookHandler({ secret });

      let receivedMeta: unknown;
      handler.on("invoices.write.successful", (_payload: WebhookPayload, meta: WebhookMetadata) => {
        receivedMeta = meta;
      });

      await handler.handle(body, headers);
      expect(receivedMeta).toMatchObject({
        eventType: "invoices.write.successful",
        messageId: expect.any(String) as unknown,
        timestamp: expect.any(Number) as unknown,
      });
    });
  });

  describe("handle() — signature failure", () => {
    it("throws WebhookVerificationError for bad signature", async () => {
      const body = makePayload("invoices.write.successful");
      await crypto.subtle.generateKey({ name: "HMAC", hash: "SHA-256" }, true, ["sign", "verify"]);
      const wrongSecret = `whsec_${btoa("wrong-key-wrong-key-wrong-key-000")}`;
      const handler = new WebhookHandler({ secret: wrongSecret });

      // Build headers with a DIFFERENT key
      const { headers } = await makeSecretAndHeaders(body);
      await expect(handler.handle(body, headers)).rejects.toThrow(WebhookVerificationError);
    });
  });

  describe("multiple handlers per event", () => {
    it("calls all matching handlers concurrently", async () => {
      const body = makePayload("invoices.write.successful");
      const { secret, headers } = await makeSecretAndHeaders(body);
      const handler = new WebhookHandler({ secret });

      const fn1 = vi.fn().mockResolvedValue(undefined);
      const fn2 = vi.fn().mockResolvedValue(undefined);
      handler.on("invoices.write.successful", fn1);
      handler.on("invoices.write.successful", fn2);

      await handler.handle(body, headers);
      expect(fn1).toHaveBeenCalledOnce();
      expect(fn2).toHaveBeenCalledOnce();
    });
  });
});

describe("createFetchHandler()", () => {
  it("returns 200 for valid webhook", async () => {
    const body = makePayload("invoices.write.successful");
    const { secret, headers } = await makeSecretAndHeaders(body);
    const handler = new WebhookHandler({ secret });
    handler.on("invoices.write.successful", vi.fn());

    const fetchHandler = createFetchHandler(handler);
    const req = new Request("https://example.com/webhooks", {
      method: "POST",
      body,
      headers,
    });

    const res = await fetchHandler(req);
    expect(res.status).toBe(200);
    const json = (await res.json()) as { ok: boolean };
    expect(json.ok).toBe(true);
  });

  it("returns 400 for invalid signature using default error handler", async () => {
    const handler = new WebhookHandler({
      secret: "whsec_" + btoa("bad-secret-key-32byteslong!!!!!"),
    });
    const fetchHandler = createFetchHandler(handler);

    const req = new Request("https://example.com/webhooks", {
      method: "POST",
      body: "{}",
      headers: new Headers({
        "svix-id": "msg_test",
        "svix-timestamp": String(Math.floor(Date.now() / 1_000)),
        "svix-signature": "v1,invalidsignature==",
      }),
    });

    const res = await fetchHandler(req);
    expect(res.status).toBe(400);
  });

  it("uses custom error handler when provided", async () => {
    const handler = new WebhookHandler({
      secret: "whsec_" + btoa("bad-secret-key-32byteslong!!!!!"),
    });
    const fetchHandler = createFetchHandler(
      handler,
      (_err) => new Response("Custom error", { status: 401 }),
    );

    const req = new Request("https://example.com/webhooks", {
      method: "POST",
      body: "{}",
      headers: new Headers({
        "svix-id": "msg_1",
        "svix-timestamp": String(Math.floor(Date.now() / 1_000)),
        "svix-signature": "v1,invalidsig==",
      }),
    });

    const res = await fetchHandler(req);
    expect(res.status).toBe(401);
  });
});
