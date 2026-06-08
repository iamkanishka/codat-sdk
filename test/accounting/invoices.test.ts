import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { CodatClient } from "../../src/client";
import { CodatError } from "../../src/error";
import type { Invoice, PushOperation } from "../../src/types";
import {
  BASE_URL,
  TEST_API_KEY,
  TEST_COMPANY_ID,
  TEST_CONNECTION_ID,
  createMockFetch,
  mockListResponse,
  server,
} from "../setup";

function makeClient(f?: typeof fetch) {
  const opts =
    f !== undefined
      ? { apiKey: TEST_API_KEY, baseUrl: BASE_URL, maxRetries: 0, fetch: f }
      : { apiKey: TEST_API_KEY, baseUrl: BASE_URL, maxRetries: 0 };
  return new CodatClient(opts);
}

/** Catches a rejected promise and asserts it is a CodatError. */
async function expectCodatError(p: Promise<unknown>): Promise<CodatError> {
  try {
    await p;
    throw new Error("Expected promise to reject");
  } catch (e) {
    if (e instanceof CodatError) return e;
    throw e;
  }
}

const inv = (o: Partial<Invoice> = {}): Invoice => ({
  id: "inv-001",
  status: "Open",
  issueDate: "2024-01-15",
  dueDate: "2024-02-15",
  currency: "GBP",
  totalAmount: 1200,
  amountDue: 1200,
  ...o,
});
const pushOp = (o: Partial<PushOperation> = {}): PushOperation => ({
  pushOperationKey: "push-001" as PushOperation["pushOperationKey"],
  companyId: TEST_COMPANY_ID as PushOperation["companyId"],
  dataConnectionId: TEST_CONNECTION_ID as PushOperation["dataConnectionId"],
  dataType: "invoices",
  status: "Pending",
  requestedOnUtc: "2024-01-15T10:00:00Z",
  validation: { errors: [], warnings: [] },
  changes: [],
  ...o,
});

describe("accounting.invoices", () => {
  describe("list()", () => {
    it("returns paginated invoices", async () => {
      const { fetch } = createMockFetch([
        {
          status: 200,
          body: mockListResponse([inv(), inv({ id: "inv-002" })], { totalResults: 2 }),
        },
      ]);
      const p = await makeClient(fetch).accounting.invoices.list(TEST_COMPANY_ID);
      expect(p.results).toHaveLength(2);
      expect(p.totalResults).toBe(2);
    });
    it("sends query and orderBy params", async () => {
      const { fetch, calls } = createMockFetch([{ status: 200, body: mockListResponse([]) }]);
      await makeClient(fetch).accounting.invoices.list(TEST_COMPANY_ID, {
        query: "status=Open&&amountDue>0",
        orderBy: "-issueDate",
      });
      expect(calls[0]?.url.searchParams.get("query")).toBe("status=Open&&amountDue>0");
      expect(calls[0]?.url.searchParams.get("orderBy")).toBe("-issueDate");
    });
    it("throws server_error on 500", async () => {
      const { fetch } = createMockFetch([
        { status: 500, body: { message: "Internal", correlationId: "c1" } },
      ]);
      const e = await expectCodatError(makeClient(fetch).accounting.invoices.list(TEST_COMPANY_ID));
      expect(e.type).toBe("server_error");
      expect(e.correlationId).toBe("c1");
    });
  });
  describe("get()", () => {
    it("fetches a single invoice", async () => {
      server.use(
        http.get(`${BASE_URL}/companies/${TEST_COMPANY_ID}/data/invoices/inv-001`, () =>
          HttpResponse.json(inv({ status: "Paid" })),
        ),
      );
      const r = await makeClient().accounting.invoices.get(TEST_COMPANY_ID, "inv-001");
      expect(r.status).toBe("Paid");
    });
    it("throws not_found for missing invoice", async () => {
      server.use(
        http.get(`${BASE_URL}/companies/${TEST_COMPANY_ID}/data/invoices/gone`, () =>
          HttpResponse.json({ message: "NF" }, { status: 404 }),
        ),
      );
      await expect(
        makeClient().accounting.invoices.get(TEST_COMPANY_ID, "gone"),
      ).rejects.toMatchObject({ type: "not_found" });
    });
  });
  describe("create()", () => {
    it("posts invoice and returns push operation", async () => {
      let body: unknown;
      server.use(
        http.post(
          `${BASE_URL}/companies/${TEST_COMPANY_ID}/connections/${TEST_CONNECTION_ID}/push/invoices`,
          async ({ request }) => {
            body = await request.json();
            return HttpResponse.json(pushOp());
          },
        ),
      );
      const r = await makeClient().accounting.invoices.create(TEST_COMPANY_ID, TEST_CONNECTION_ID, {
        status: "Draft",
        issueDate: "2024-01-15",
      });
      expect(r.status).toBe("Pending");
      expect((body as { status: string }).status).toBe("Draft");
    });
  });
  describe("update()", () => {
    it("puts updated invoice and returns push operation", async () => {
      server.use(
        http.put(
          `${BASE_URL}/companies/${TEST_COMPANY_ID}/connections/${TEST_CONNECTION_ID}/push/invoices/inv-001`,
          () => HttpResponse.json(pushOp({ status: "Processing" })),
        ),
      );
      const r = await makeClient().accounting.invoices.update(
        TEST_COMPANY_ID,
        TEST_CONNECTION_ID,
        "inv-001",
        { status: "Void" },
      );
      expect(r.status).toBe("Processing");
    });
  });
  describe("iterate()", () => {
    it("lazily streams all invoices", async () => {
      const p1 = mockListResponse([inv({ id: "i1" }), inv({ id: "i2" })], {
        pageSize: 2,
        totalResults: 3,
      });
      const p2 = mockListResponse([inv({ id: "i3" })], {
        pageNumber: 2,
        pageSize: 2,
        totalResults: 3,
      });
      const { fetch, calls } = createMockFetch([
        { status: 200, body: p1 },
        { status: 200, body: p2 },
      ]);
      const ids: string[] = [];
      for await (const i of makeClient(fetch).accounting.invoices.iterate(TEST_COMPANY_ID))
        ids.push(i.id);
      expect(ids).toEqual(["i1", "i2", "i3"]);
      expect(calls).toHaveLength(2);
    });
    it("only calls API once when take(1) is used", async () => {
      const big = mockListResponse(
        Array.from({ length: 100 }, (_, i) => inv({ id: `inv-${i}` })),
        { totalResults: 1000, pageSize: 100 },
      );
      const { fetch, calls } = createMockFetch([{ status: 200, body: big }]);
      const first = await makeClient(fetch).accounting.invoices.iterate(TEST_COMPANY_ID).take(1);
      expect(first).toHaveLength(1);
      expect(calls).toHaveLength(1);
    });
  });
  describe("listAttachments()", () => {
    it("returns attachment list", async () => {
      server.use(
        http.get(`${BASE_URL}/companies/${TEST_COMPANY_ID}/data/invoices/inv-001/attachments`, () =>
          HttpResponse.json({ attachments: [{ id: "att-1", name: "invoice.pdf" }] }),
        ),
      );
      const r = await makeClient().accounting.invoices.listAttachments(TEST_COMPANY_ID, "inv-001");
      expect(r).toHaveLength(1);
      expect(r[0]?.name).toBe("invoice.pdf");
    });
  });
});

// ---------------------------------------------------------------------------
// Invoice attachments (binary upload/download — covers resource.ts binary helpers)
// ---------------------------------------------------------------------------
const CO = TEST_COMPANY_ID;
const CN = TEST_CONNECTION_ID;

describe("accounting.invoices — attachments", () => {
  it("uploadAttachment() POSTs binary with content-type header", async () => {
    let contentType: string | null = null;
    server.use(
      http.post(
        `${BASE_URL}/companies/${CO}/connections/${CN}/push/invoices/inv-001/attachments`,
        ({ request }) => {
          contentType = request.headers.get("content-type");
          return new HttpResponse(null, { status: 204 });
        },
      ),
    );
    const file = new Blob(["fake-pdf-bytes"], { type: "application/pdf" });
    await makeClient().accounting.invoices.uploadAttachment(
      CO,
      CN,
      "inv-001",
      file,
      "application/pdf",
    );
    expect(contentType).toBe("application/pdf");
  });

  it("downloadAttachment() returns ArrayBuffer", async () => {
    server.use(
      http.get(
        `${BASE_URL}/companies/${CO}/data/invoices/inv-001/attachments/att-1/download`,
        () =>
          new HttpResponse(new Uint8Array([10, 20, 30]), {
            status: 200,
            headers: { "content-type": "application/octet-stream" },
          }),
      ),
    );
    const buf = await makeClient().accounting.invoices.downloadAttachment(CO, "inv-001", "att-1");
    expect(buf).toBeInstanceOf(ArrayBuffer);
  });

  it("getCreateModel() returns push model schema", async () => {
    server.use(
      http.get(`${BASE_URL}/companies/${CO}/connections/${CN}/push/invoices/model`, () =>
        HttpResponse.json({ requiredFields: ["status", "issueDate"] }),
      ),
    );
    const m = await makeClient().accounting.invoices.getCreateModel(CO, CN);
    expect(Array.isArray(m.requiredFields)).toBe(true);
  });

  it("deleteInvoice() DELETEs and returns push operation", async () => {
    server.use(
      http.delete(`${BASE_URL}/companies/${CO}/connections/${CN}/push/invoices/inv-001`, () =>
        HttpResponse.json(
          pushOp({
            pushOperationKey: "key-del" as PushOperation["pushOperationKey"],
            dataType: "invoices",
          }),
        ),
      ),
    );
    const r = await makeClient().accounting.invoices.deleteInvoice(CO, CN, "inv-001");
    expect(r.dataType).toBe("invoices");
  });
});
