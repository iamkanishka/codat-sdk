import { http, HttpResponse, type JsonBodyType } from "msw";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll } from "vitest";

// ---------------------------------------------------------------------------
// MSW server
// ---------------------------------------------------------------------------
export const server = setupServer();
beforeAll(() => server.listen({ onUnhandledRequest: "warn" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

// ---------------------------------------------------------------------------
// Test constants
// ---------------------------------------------------------------------------
export const BASE_URL = "https://api.codat.io";
export const TEST_API_KEY = "test-api-key-abc123";
export const TEST_COMPANY_ID = "co-test-0000-0000-0000-000000000001";
export const TEST_CONNECTION_ID = "cn-test-0000-0000-0000-000000000001";

export function expectedAuthHeader(): string {
  return `Basic ${btoa(TEST_API_KEY)}`;
}

// ---------------------------------------------------------------------------
// Mock fetch factory
// ---------------------------------------------------------------------------
export interface MockCall {
  url: URL;
  method: string;
  headers: Record<string, string>;
  body?: unknown;
}

export function createMockFetch(
  responses: Array<{ status: number; body: unknown; headers?: Record<string, string> }>,
): { fetch: typeof fetch; calls: MockCall[] } {
  const calls: MockCall[] = [];
  let idx = 0;

  // Not async — returns a synchronously resolved Promise (no await needed)
  const mockFetch = (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = new URL(
      typeof input === "string" ? input : input instanceof URL ? input.href : input.url,
    );

    const reqHeaders: Record<string, string> = {};
    if (init?.headers != null) {
      const h = new Headers(init.headers);
      h.forEach((v, k) => {
        reqHeaders[k] = v;
      });
    }

    let body: unknown;
    if (init?.body != null) {
      try {
        body = JSON.parse(init.body as string);
      } catch {
        body = init.body;
      }
    }

    calls.push({ url, method: init?.method ?? "GET", headers: reqHeaders, body });

    const resp = responses[idx++] ?? responses[responses.length - 1];
    if (resp == null) throw new Error("createMockFetch: no response configured");

    const resHeaders = new Headers({
      "content-type": "application/json",
      ...(resp.headers ?? {}),
    });
    return Promise.resolve(
      new Response(JSON.stringify(resp.body), { status: resp.status, headers: resHeaders }),
    );
  };

  return { fetch: mockFetch, calls };
}

// ---------------------------------------------------------------------------
// MSW helpers
// ---------------------------------------------------------------------------
export function mockListResponse<T extends JsonBodyType>(
  results: T[],
  overrides: Partial<{ pageNumber: number; pageSize: number; totalResults: number }> = {},
) {
  return {
    results,
    pageNumber: overrides.pageNumber ?? 1,
    pageSize: overrides.pageSize ?? 100,
    totalResults: overrides.totalResults ?? results.length,
  };
}

export function mockGet<T extends JsonBodyType>(path: string, body: T, status = 200): void {
  server.use(http.get(`${BASE_URL}${path}`, () => HttpResponse.json(body, { status })));
}
export function mockPost<T extends JsonBodyType>(
  path: string,
  responseBody: T,
  status = 200,
): void {
  server.use(http.post(`${BASE_URL}${path}`, () => HttpResponse.json(responseBody, { status })));
}
export function mockPut<T extends JsonBodyType>(path: string, responseBody: T, status = 200): void {
  server.use(http.put(`${BASE_URL}${path}`, () => HttpResponse.json(responseBody, { status })));
}
export function mockDelete(path: string, status = 204): void {
  server.use(http.delete(`${BASE_URL}${path}`, () => new HttpResponse(null, { status })));
}
export function mockError(
  method: "get" | "post" | "put" | "patch" | "delete",
  path: string,
  status: number,
  body: Record<string, unknown> = {},
): void {
  server.use(http[method](`${BASE_URL}${path}`, () => HttpResponse.json(body, { status })));
}
