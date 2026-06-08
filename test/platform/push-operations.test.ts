import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";
import { CodatClient } from "../../src/client";
import { CodatError } from "../../src/error";
import type { PushOperation } from "../../src/types";
import {
  BASE_URL,
  TEST_API_KEY,
  TEST_COMPANY_ID,
  createMockFetch,
  mockListResponse,
  server,
} from "../setup";

const PUSH_KEY = "push-key-001" as PushOperation["pushOperationKey"];

function makeClient(f?: typeof fetch) {
  const opts =
    f !== undefined
      ? { apiKey: TEST_API_KEY, baseUrl: BASE_URL, maxRetries: 0, fetch: f }
      : { apiKey: TEST_API_KEY, baseUrl: BASE_URL, maxRetries: 0 };
  return new CodatClient(opts);
}

async function expectCodatError(p: Promise<unknown>): Promise<CodatError> {
  try {
    await p;
    throw new Error("Expected promise to reject");
  } catch (e) {
    if (e instanceof CodatError) return e;
    throw e;
  }
}

const op = (o: Partial<PushOperation> = {}): PushOperation => ({
  pushOperationKey: PUSH_KEY,
  companyId: TEST_COMPANY_ID as PushOperation["companyId"],
  dataConnectionId: "conn-1" as PushOperation["dataConnectionId"],
  dataType: "invoices",
  status: "Pending",
  requestedOnUtc: "2024-01-01T10:00:00Z",
  validation: { errors: [], warnings: [] },
  changes: [],
  ...o,
});

describe("platform.pushOperations", () => {
  describe("list()", () => {
    it("returns paginated push operations", async () => {
      const { fetch } = createMockFetch([
        {
          status: 200,
          body: mockListResponse([
            op(),
            op({ pushOperationKey: "k2" as PushOperation["pushOperationKey"] }),
          ]),
        },
      ]);
      const r = await makeClient(fetch).platform.pushOperations.list(TEST_COMPANY_ID);
      expect(r.results).toHaveLength(2);
    });
  });

  describe("get()", () => {
    it("fetches a single push operation", async () => {
      server.use(
        http.get(`${BASE_URL}/companies/${TEST_COMPANY_ID}/push/${PUSH_KEY}`, () =>
          HttpResponse.json(op({ status: "Success" })),
        ),
      );
      const r = await makeClient().platform.pushOperations.get(TEST_COMPANY_ID, PUSH_KEY);
      expect(r.status).toBe("Success");
    });
    it("throws not_found for invalid key", async () => {
      server.use(
        http.get(`${BASE_URL}/companies/${TEST_COMPANY_ID}/push/bad`, () =>
          HttpResponse.json({ message: "NF" }, { status: 404 }),
        ),
      );
      const e = await expectCodatError(
        makeClient().platform.pushOperations.get(TEST_COMPANY_ID, "bad"),
      );
      expect(e.type).toBe("not_found");
    });
  });

  describe("pollUntilDone()", () => {
    it("returns immediately when already terminal", async () => {
      server.use(
        http.get(`${BASE_URL}/companies/${TEST_COMPANY_ID}/push/${PUSH_KEY}`, () =>
          HttpResponse.json(op({ status: "Success", data: { id: "inv-1" } })),
        ),
      );
      const r = await makeClient().platform.pushOperations.pollUntilDone(
        TEST_COMPANY_ID,
        PUSH_KEY,
        { pollIntervalMs: 10 },
      );
      expect(r.status).toBe("Success");
    });

    it("polls until operation completes", async () => {
      const ops = [
        op({ status: "Pending" }),
        op({ status: "Processing" }),
        op({ status: "Success" }),
      ];
      let i = 0;
      server.use(
        http.get(`${BASE_URL}/companies/${TEST_COMPANY_ID}/push/${PUSH_KEY}`, () =>
          HttpResponse.json(ops[i++]),
        ),
      );
      const onPoll = vi.fn();
      const r = await makeClient().platform.pushOperations.pollUntilDone(
        TEST_COMPANY_ID,
        PUSH_KEY,
        { pollIntervalMs: 5, onPoll },
      );
      expect(r.status).toBe("Success");
      expect(onPoll).toHaveBeenCalledTimes(3);
    });

    it("throws timeout when operation never completes", async () => {
      server.use(
        http.get(`${BASE_URL}/companies/${TEST_COMPANY_ID}/push/${PUSH_KEY}`, () =>
          HttpResponse.json(op({ status: "Processing" })),
        ),
      );
      const e = await expectCodatError(
        makeClient().platform.pushOperations.pollUntilDone(TEST_COMPANY_ID, PUSH_KEY, {
          pollIntervalMs: 5,
          timeoutMs: 20,
        }),
      );
      expect(e.type).toBe("timeout");
    });

    it("throws abort when signal is aborted", async () => {
      server.use(
        http.get(`${BASE_URL}/companies/${TEST_COMPANY_ID}/push/${PUSH_KEY}`, () =>
          HttpResponse.json(op({ status: "Processing" })),
        ),
      );
      const ctrl = new AbortController();
      ctrl.abort();
      const e = await expectCodatError(
        makeClient().platform.pushOperations.pollUntilDone(TEST_COMPANY_ID, PUSH_KEY, {
          signal: ctrl.signal,
        }),
      );
      expect(e.type).toBe("abort");
    });
  });
});
