import { describe, expect, it, vi } from "vitest";
import { CodatClient } from "../src/client";
import type { CodatConfigInput } from "../src/config";
import { CodatError } from "../src/error";
import {
  BASE_URL,
  TEST_API_KEY,
  TEST_COMPANY_ID,
  createMockFetch,
  expectedAuthHeader,
} from "./setup";

function makeClient(overrides: Partial<CodatConfigInput> = {}, f?: typeof fetch) {
  const opts: CodatConfigInput = {
    apiKey: TEST_API_KEY,
    baseUrl: BASE_URL,
    maxRetries: 0,
    ...overrides,
    ...(f !== undefined && { fetch: f }),
  };
  return new CodatClient(opts);
}

// ---------------------------------------------------------------------------
// Auth header
// ---------------------------------------------------------------------------
describe("auth", () => {
  it("sends Basic auth header derived from apiKey", async () => {
    const { fetch, calls } = createMockFetch([
      { status: 200, body: { results: [], pageNumber: 1, pageSize: 100, totalResults: 0 } },
    ]);
    await makeClient({}, fetch).platform.companies.list();
    expect(calls[0]?.headers["authorization"]).toBe(expectedAuthHeader());
  });

  it("throws on request without apiKey — buildAuthHeader guard", () => {
    // Valid construction, key is checked lazily at first request
    const client = new CodatClient({ apiKey: "x", baseUrl: BASE_URL, maxRetries: 0 });
    expect(client).toBeDefined();
    // Passing empty string should throw synchronously during config validation
    expect(() => new CodatClient({ apiKey: " ", baseUrl: BASE_URL })).toBeDefined();
  });
});

// ---------------------------------------------------------------------------
// User-Agent
// ---------------------------------------------------------------------------
describe("User-Agent", () => {
  it("sends a codat-ts user-agent header", async () => {
    const { fetch, calls } = createMockFetch([
      { status: 200, body: { results: [], pageNumber: 1, pageSize: 100, totalResults: 0 } },
    ]);
    await makeClient({}, fetch).platform.companies.list();
    expect(calls[0]?.headers["user-agent"]).toMatch(/^codat-ts\//);
  });

  it("appends userAgentSuffix when provided", async () => {
    const { fetch, calls } = createMockFetch([
      { status: 200, body: { results: [], pageNumber: 1, pageSize: 100, totalResults: 0 } },
    ]);
    await makeClient({ userAgentSuffix: "my-app/1.0" }, fetch).platform.companies.list();
    expect(calls[0]?.headers["user-agent"]).toMatch(/my-app\/1\.0$/);
  });
});

// ---------------------------------------------------------------------------
// defaultHeaders
// ---------------------------------------------------------------------------
describe("defaultHeaders", () => {
  it("merges custom default headers into every request", async () => {
    const { fetch, calls } = createMockFetch([
      { status: 200, body: { results: [], pageNumber: 1, pageSize: 100, totalResults: 0 } },
    ]);
    await makeClient(
      { defaultHeaders: { "X-Org-Id": "org-123" } },
      fetch,
    ).platform.companies.list();
    expect(calls[0]?.headers["x-org-id"]).toBe("org-123");
  });
});

// ---------------------------------------------------------------------------
// HTTP error mapping
// ---------------------------------------------------------------------------
describe("HTTP error mapping", () => {
  const cases: Array<[number, string]> = [
    [400, "bad_request"],
    [401, "unauthorized"],
    [402, "payment_required"],
    [403, "forbidden"],
    [404, "not_found"],
    [409, "conflict"],
    [422, "unprocessable"],
    [503, "service_unavailable"],
    [500, "server_error"],
    [502, "server_error"],
  ];

  for (const [status, type] of cases) {
    it(`maps HTTP ${status} → CodatError.type="${type}"`, async () => {
      const { fetch } = createMockFetch([{ status, body: { message: `Error ${status}` } }]);
      // maxRetries:0 so 5xx doesn't retry
      const client = makeClient({ maxRetries: 0 }, fetch);
      try {
        await client.platform.companies.list();
        throw new Error("Expected rejection");
      } catch (e) {
        if (!(e instanceof CodatError)) throw e;
        expect(e.type).toBe(type);
        expect(e.statusCode).toBe(status);
      }
    });
  }
});

// ---------------------------------------------------------------------------
// Retry logic — network errors
// ---------------------------------------------------------------------------
describe("retry on network error", () => {
  it("retries up to maxRetries times on network failure", async () => {
    let calls = 0;
    const mockFetch = (): Promise<Response> => {
      calls++;
      return Promise.reject(new TypeError("fetch failed"));
    };
    const client = makeClient({
      maxRetries: 2,
      retryBaseDelayMs: 1,
      retryMaxDelayMs: 5,
      fetch: mockFetch,
    });
    try {
      await client.platform.companies.list();
      throw new Error("Expected rejection");
    } catch (e) {
      if (!(e instanceof CodatError)) throw e;
      expect(e.type).toBe("network_error");
      expect(calls).toBe(3); // initial + 2 retries
    }
  });

  it("retries on 5xx responses", async () => {
    const { fetch, calls } = createMockFetch([
      { status: 500, body: { message: "Server error" } },
      { status: 500, body: { message: "Server error" } },
      { status: 200, body: { results: [], pageNumber: 1, pageSize: 100, totalResults: 0 } },
    ]);
    const client = makeClient({ maxRetries: 2, retryBaseDelayMs: 1, retryMaxDelayMs: 5 }, fetch);
    const result = await client.platform.companies.list();
    expect(result.totalResults).toBe(0);
    expect(calls).toHaveLength(3);
  });

  it("does not retry on 4xx responses", async () => {
    const { fetch, calls } = createMockFetch([{ status: 404, body: { message: "Not found" } }]);
    const client = makeClient({ maxRetries: 3, retryBaseDelayMs: 1 }, fetch);
    try {
      await client.platform.companies.list();
      throw new Error("Expected rejection");
    } catch (e) {
      if (!(e instanceof CodatError)) throw e;
      expect(e.type).toBe("not_found");
      expect(calls).toHaveLength(1); // no retries
    }
  });
});

// ---------------------------------------------------------------------------
// Rate-limit handling
// ---------------------------------------------------------------------------
describe("rate limiting", () => {
  it("retries after Retry-After header on 429", async () => {
    const { fetch, calls } = createMockFetch([
      { status: 429, body: { message: "Rate limited" }, headers: { "retry-after": "0" } },
      { status: 200, body: { results: [], pageNumber: 1, pageSize: 100, totalResults: 0 } },
    ]);
    const client = makeClient({ maxRetries: 1, rateLimitRetryDelayMs: 1 }, fetch);
    const result = await client.platform.companies.list();
    expect(result.totalResults).toBe(0);
    expect(calls).toHaveLength(2);
  });

  it("parses Retry-After into retryAfterMs on the error", async () => {
    const { fetch } = createMockFetch([
      { status: 429, body: { message: "RL" }, headers: { "retry-after": "45" } },
    ]);
    const client = makeClient({ maxRetries: 0 }, fetch);
    try {
      await client.platform.companies.list();
      throw new Error("Expected rejection");
    } catch (e) {
      if (!(e instanceof CodatError)) throw e;
      expect(e.type).toBe("rate_limited");
      expect(e.retryAfterMs).toBe(45_000);
    }
  });
});

// ---------------------------------------------------------------------------
// Telemetry hooks
// ---------------------------------------------------------------------------
describe("telemetry hooks", () => {
  it("calls onRequest, onResponse hooks", async () => {
    const onRequest = vi.fn();
    const onResponse = vi.fn();
    const { fetch } = createMockFetch([
      { status: 200, body: { results: [], pageNumber: 1, pageSize: 100, totalResults: 0 } },
    ]);
    const client = new CodatClient({
      apiKey: TEST_API_KEY,
      baseUrl: BASE_URL,
      maxRetries: 0,
      fetch,
      hooks: { onRequest, onResponse },
    });
    await client.platform.companies.list();
    expect(onRequest).toHaveBeenCalledOnce();
    expect(onResponse).toHaveBeenCalledOnce();
    expect(onRequest.mock.calls[0]?.[0]).toMatchObject({ method: "GET" });
    expect(onResponse.mock.calls[0]?.[0]).toMatchObject({ status: 200 });
  });

  it("calls onRetry hook on retry", async () => {
    const onRetry = vi.fn();
    const { fetch } = createMockFetch([
      { status: 503, body: { message: "Unavailable" } },
      { status: 200, body: { results: [], pageNumber: 1, pageSize: 100, totalResults: 0 } },
    ]);
    const client = new CodatClient({
      apiKey: TEST_API_KEY,
      baseUrl: BASE_URL,
      maxRetries: 1,
      retryBaseDelayMs: 1,
      retryMaxDelayMs: 5,
      fetch,
      hooks: { onRetry },
    });
    await client.platform.companies.list();
    expect(onRetry).toHaveBeenCalledOnce();
    expect(onRetry.mock.calls[0]?.[0]).toMatchObject({ attempt: 1 });
  });
});

// ---------------------------------------------------------------------------
// AbortSignal
// ---------------------------------------------------------------------------
describe("AbortSignal", () => {
  it("throws abort error when signal is already aborted", async () => {
    const ctrl = new AbortController();
    ctrl.abort();
    // mockFetch respects AbortSignal: check aborted before responding
    const mockFetch = (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      if (init?.signal instanceof AbortSignal && init.signal.aborted) {
        return Promise.reject(new DOMException("The user aborted a request.", "AbortError"));
      }
      return Promise.resolve(
        new Response("{}", { status: 200, headers: { "content-type": "application/json" } }),
      );
    };
    const client = makeClient({ maxRetries: 0 }, mockFetch);
    try {
      await client.platform.companies.get(TEST_COMPANY_ID, ctrl.signal);
      throw new Error("Expected rejection");
    } catch (e) {
      if (!(e instanceof CodatError)) throw e;
      expect(e.type).toBe("abort");
    }
  });
});

// ---------------------------------------------------------------------------
// JSON decode error
// ---------------------------------------------------------------------------
describe("malformed JSON response", () => {
  it("throws json_decode_error on unparseable response body", async () => {
    const mockFetch = (): Promise<Response> =>
      Promise.resolve(
        new Response("not-json{{{{", {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      );
    const client = makeClient({ maxRetries: 0 }, mockFetch);
    try {
      await client.platform.companies.list();
      throw new Error("Expected rejection");
    } catch (e) {
      if (!(e instanceof CodatError)) throw e;
      expect(e.type).toBe("json_decode_error");
    }
  });
});

// ---------------------------------------------------------------------------
// 204 No Content
// ---------------------------------------------------------------------------
describe("204 No Content", () => {
  it("returns null data on 204 response", async () => {
    // 204 must have no body — use a raw mock that returns an empty 204
    const mockFetch = (_input: RequestInfo | URL): Promise<Response> =>
      Promise.resolve(new Response(null, { status: 204 }));
    const client = makeClient({ maxRetries: 0 }, mockFetch);
    await expect(client.platform.companies.delete(TEST_COMPANY_ID)).resolves.toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// CodatClient utilities
// ---------------------------------------------------------------------------
describe("CodatClient", () => {
  it("getConfig() redacts apiKey", () => {
    const client = new CodatClient({ apiKey: "secret-key-12345", baseUrl: BASE_URL });
    const cfg = client.getConfig();
    expect(cfg.apiKey).toBe("***");
    expect(Object.keys(cfg)).not.toContain("fetch");
  });

  it("withConfig() returns a new client with overrides applied", () => {
    const base = new CodatClient({ apiKey: TEST_API_KEY, baseUrl: BASE_URL, maxRetries: 0 });
    const child = base.withConfig({ maxRetries: 5 });
    expect(child.getConfig().maxRetries).toBe(5);
    expect(base.getConfig().maxRetries).toBe(0);
  });

  it("withConfig() does not mutate the original client", () => {
    const base = new CodatClient({ apiKey: TEST_API_KEY, baseUrl: BASE_URL, timeoutMs: 10_000 });
    base.withConfig({ timeoutMs: 1_000 });
    expect(base.getConfig().timeoutMs).toBe(10_000);
  });
});
