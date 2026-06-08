import { http, HttpResponse, type JsonBodyType } from "msw";
import { describe, expect, it } from "vitest";
import { CodatClient } from "../../src/client";
import { CodatError } from "../../src/error";
import type { Company } from "../../src/types";
import {
  BASE_URL,
  TEST_API_KEY,
  TEST_COMPANY_ID,
  mockDelete,
  mockListResponse,
  server,
} from "../setup";

const client = new CodatClient({ apiKey: TEST_API_KEY, baseUrl: BASE_URL, maxRetries: 0 });

const mockCompany = (o: Partial<Company> = {}): Company => ({
  id: TEST_COMPANY_ID as Company["id"],
  name: "Acme Corp",
  redirect: "https://link.codat.io",
  status: "Active",
  ...o,
});

async function expectCodatError(p: Promise<unknown>): Promise<CodatError> {
  try {
    await p;
    throw new Error("Expected promise to reject");
  } catch (e) {
    if (e instanceof CodatError) return e;
    throw e;
  }
}

function useGet(path: string, body: JsonBodyType, status = 200) {
  server.use(
    http.get(
      new RegExp(`^${BASE_URL.replace(/\./g, "\\.")}${path.replace(/\//g, "\\/")}(\\?.*)?$`),
      () => HttpResponse.json(body, { status }),
    ),
  );
}

describe("platform.companies", () => {
  describe("list()", () => {
    it("returns a paginated list of companies", async () => {
      useGet(
        "/companies",
        mockListResponse([mockCompany(), mockCompany({ id: "co-2" as Company["id"] })]),
      );
      const r = await client.platform.companies.list();
      expect(r.results).toHaveLength(2);
      expect(r.hasMore).toBe(false);
    });

    it("forwards page and pageSize params", async () => {
      let capturedParams: URLSearchParams | undefined;
      server.use(
        http.get(new RegExp(`${BASE_URL.replace(/\./g, "\\.")}/companies`), ({ request }) => {
          capturedParams = new URL(request.url).searchParams;
          return HttpResponse.json(mockListResponse([]));
        }),
      );
      await client.platform.companies.list({ page: 2, pageSize: 50 });
      expect(capturedParams).toBeDefined();
      expect(capturedParams?.get("pageNumber")).toBe("2");
      expect(capturedParams?.get("pageSize")).toBe("50");
    });

    it("forwards query param", async () => {
      let capturedParams: URLSearchParams | undefined;
      server.use(
        http.get(new RegExp(`${BASE_URL.replace(/\./g, "\\.")}/companies`), ({ request }) => {
          capturedParams = new URL(request.url).searchParams;
          return HttpResponse.json(mockListResponse([]));
        }),
      );
      await client.platform.companies.list({ query: "name=Acme" });
      expect(capturedParams).toBeDefined();
      expect(capturedParams?.get("query")).toBe("name=Acme");
    });

    it("throws CodatError on 401", async () => {
      useGet("/companies", { message: "Unauthorized" }, 401);
      await expect(client.platform.companies.list()).rejects.toMatchObject({
        type: "unauthorized",
      });
    });

    it("throws rate_limited on 429 with retryAfterMs", async () => {
      server.use(
        http.get(new RegExp(`${BASE_URL.replace(/\./g, "\\.")}/companies`), () =>
          HttpResponse.json({ message: "RL" }, { status: 429, headers: { "retry-after": "30" } }),
        ),
      );
      const err = await expectCodatError(client.platform.companies.list());
      expect(err.type).toBe("rate_limited");
      expect(err.retryAfterMs).toBe(30_000);
    });

    it("sends correct Authorization header", async () => {
      let authHeader: string | null = null;
      server.use(
        http.get(new RegExp(`${BASE_URL.replace(/\./g, "\\.")}/companies`), ({ request }) => {
          authHeader = request.headers.get("authorization");
          return HttpResponse.json(mockListResponse([]));
        }),
      );
      await client.platform.companies.list();
      expect(authHeader).toBe(`Basic ${btoa(TEST_API_KEY)}`);
    });
  });

  describe("get()", () => {
    it("returns a single company", async () => {
      server.use(
        http.get(`${BASE_URL}/companies/${TEST_COMPANY_ID}`, () =>
          HttpResponse.json(mockCompany()),
        ),
      );
      expect((await client.platform.companies.get(TEST_COMPANY_ID)).name).toBe("Acme Corp");
    });
    it("throws not_found", async () => {
      server.use(
        http.get(`${BASE_URL}/companies/unk`, () =>
          HttpResponse.json({ message: "NF", correlationId: "c1" }, { status: 404 }),
        ),
      );
      const e = await expectCodatError(client.platform.companies.get("unk"));
      expect(e.type).toBe("not_found");
      expect(e.correlationId).toBe("c1");
    });
  });

  describe("create()", () => {
    it("creates a company", async () => {
      let body: unknown;
      server.use(
        http.post(`${BASE_URL}/companies`, async ({ request }) => {
          body = await request.json();
          return HttpResponse.json(mockCompany({ name: "New" }));
        }),
      );
      const r = await client.platform.companies.create({ name: "New" });
      expect(r.name).toBe("New");
      expect((body as { name: string }).name).toBe("New");
    });
  });

  describe("update()", () => {
    it("updates a company", async () => {
      server.use(
        http.put(`${BASE_URL}/companies/${TEST_COMPANY_ID}`, () =>
          HttpResponse.json(mockCompany({ name: "Updated" })),
        ),
      );
      expect(
        (await client.platform.companies.update(TEST_COMPANY_ID, { name: "Updated" })).name,
      ).toBe("Updated");
    });
  });

  describe("delete()", () => {
    it("deletes without error", async () => {
      mockDelete(`/companies/${TEST_COMPANY_ID}`);
      await expect(client.platform.companies.delete(TEST_COMPANY_ID)).resolves.toBeUndefined();
    });
  });

  describe("iterate()", () => {
    it("streams across multiple pages", async () => {
      const p1 = mockListResponse(
        [mockCompany({ id: "c1" as Company["id"] }), mockCompany({ id: "c2" as Company["id"] })],
        { pageSize: 2, totalResults: 3 },
      );
      const p2 = mockListResponse([mockCompany({ id: "c3" as Company["id"] })], {
        pageNumber: 2,
        pageSize: 2,
        totalResults: 3,
      });
      let calls = 0;
      server.use(
        http.get(new RegExp(`${BASE_URL.replace(/\./g, "\\.")}/companies`), ({ request }) => {
          calls++;
          const page = new URL(request.url).searchParams.get("pageNumber");
          return HttpResponse.json(page === "2" ? p2 : p1);
        }),
      );
      const all: Company[] = [];
      for await (const c of client.platform.companies.iterate()) all.push(c);
      expect(all).toHaveLength(3);
      expect(calls).toBe(2);
    });
  });

  describe("getAccessToken()", () => {
    it("returns token", async () => {
      server.use(
        http.post(`${BASE_URL}/companies/${TEST_COMPANY_ID}/accessToken`, () =>
          HttpResponse.json({ accessToken: "tok_abc" }),
        ),
      );
      expect((await client.platform.companies.getAccessToken(TEST_COMPANY_ID)).accessToken).toBe(
        "tok_abc",
      );
    });
  });

  describe("updateTags()", () => {
    it("PATCHes company tags", async () => {
      let body: unknown;
      server.use(
        http.patch(`${BASE_URL}/companies/${TEST_COMPANY_ID}`, async ({ request }) => {
          body = await request.json();
          return HttpResponse.json(mockCompany({ name: "Acme Corp" }));
        }),
      );
      await client.platform.companies.updateTags(TEST_COMPANY_ID, { environment: "production" });
      expect((body as { tags: Record<string, string> }).tags).toMatchObject({
        environment: "production",
      });
    });
  });
});
