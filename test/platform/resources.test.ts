/**
 * Coverage tests for platform resources not covered elsewhere:
 * connections, data-status, api-keys, sync-settings, platform webhooks.
 */
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { CodatClient } from "../../src/client";
import type { Connection, SyncSettings, WebhookConsumer } from "../../src/types";
import { BASE_URL, TEST_API_KEY, TEST_COMPANY_ID, TEST_CONNECTION_ID, server } from "../setup";

const client = new CodatClient({ apiKey: TEST_API_KEY, baseUrl: BASE_URL, maxRetries: 0 });
const CO = TEST_COMPANY_ID;
const CN = TEST_CONNECTION_ID;

const conn = (o: Partial<Connection> = {}): Connection => ({
  id: CN as Connection["id"],
  integrationId: "xero",
  integrationKey: "xero",
  platformName: "Xero",
  status: "Linked",
  created: "2024-01-01T00:00:00Z",
  ...o,
});

// ---------------------------------------------------------------------------
// Connections
// ---------------------------------------------------------------------------
describe("platform.connections", () => {
  it("list() returns connections", async () => {
    server.use(
      http.get(`${BASE_URL}/companies/${CO}/connections`, () =>
        HttpResponse.json({ results: [conn()], pageNumber: 1, pageSize: 100, totalResults: 1 }),
      ),
    );
    expect((await client.platform.connections.list(CO)).results[0]?.platformName).toBe("Xero");
  });

  it("get() fetches single connection", async () => {
    server.use(
      http.get(`${BASE_URL}/companies/${CO}/connections/${CN}`, () => HttpResponse.json(conn())),
    );
    expect((await client.platform.connections.get(CO, CN)).status).toBe("Linked");
  });

  it("create() POSTs a new connection", async () => {
    let body: unknown;
    server.use(
      http.post(`${BASE_URL}/companies/${CO}/connections`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(conn({ status: "PendingAuth" }));
      }),
    );
    const r = await client.platform.connections.create(CO, { platformKey: "xero" });
    expect(r.status).toBe("PendingAuth");
    expect((body as { platformKey: string }).platformKey).toBe("xero");
  });

  it("unlink() PATCHes connection status", async () => {
    let body: unknown;
    server.use(
      http.patch(`${BASE_URL}/companies/${CO}/connections/${CN}`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(conn({ status: "Unlinked" }));
      }),
    );
    const r = await client.platform.connections.unlink(CO, CN);
    expect(r.status).toBe("Unlinked");
    expect((body as { status: string }).status).toBe("Unlinked");
  });

  it("delete() DELETEs connection", async () => {
    server.use(
      http.delete(
        `${BASE_URL}/companies/${CO}/connections/${CN}`,
        () => new HttpResponse(null, { status: 204 }),
      ),
    );
    await expect(client.platform.connections.delete(CO, CN)).resolves.toBeUndefined();
  });

  it("getAuthorizationUrl() GETs auth URL", async () => {
    server.use(
      http.get(`${BASE_URL}/companies/${CO}/connections/${CN}/authorization`, () =>
        HttpResponse.json({ url: "https://oauth.xero.com/auth?..." }),
      ),
    );
    const r = await client.platform.connections.getAuthorizationUrl(CO, CN);
    expect(r.url).toContain("xero.com");
  });

  it("iterate() returns a PageIterator", () => {
    expect(typeof client.platform.connections.iterate(CO)[Symbol.asyncIterator]).toBe("function");
  });

  it("refresh() POSTs to trigger a sync", async () => {
    let called = false;
    server.use(
      http.post(`${BASE_URL}/companies/${CO}/connections/${CN}/push/bankAccounts`, () => {
        called = true;
        return new HttpResponse(null, { status: 200 });
      }),
    );
    await client.platform.connections.refresh(CO, CN);
    expect(called).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// DataStatus
// ---------------------------------------------------------------------------
describe("platform.dataStatus", () => {
  const statusMap = {
    invoices: { currentStatus: "Complete", lastSuccessfulSync: "2024-01-01T00:00:00Z" },
  };

  it("getAll() returns all data type statuses", async () => {
    server.use(
      http.get(`${BASE_URL}/companies/${CO}/dataStatus`, () => HttpResponse.json(statusMap)),
    );
    const r = await client.platform.dataStatus.getAll(CO);
    expect(r["invoices"]).toMatchObject({ currentStatus: "Complete" });
  });

  it("get() returns a single data type status", async () => {
    server.use(
      http.get(`${BASE_URL}/companies/${CO}/dataStatus/invoices`, () =>
        HttpResponse.json({
          currentStatus: "Complete",
          lastSuccessfulSync: "2024-01-01T00:00:00Z",
        }),
      ),
    );
    const r = await client.platform.dataStatus.get(CO, "invoices");
    expect(r.currentStatus).toBe("Complete");
  });

  it("queue() POSTs a data sync job", async () => {
    server.use(
      http.post(`${BASE_URL}/companies/${CO}/data/queue/invoices`, () =>
        HttpResponse.json({ id: "job-001" }),
      ),
    );
    const r = await client.platform.dataStatus.queue(CO, CN, "invoices");
    expect(r.id).toBe("job-001");
  });

  it("queueAll() POSTs to data/all", async () => {
    let called = false;
    server.use(
      http.post(`${BASE_URL}/companies/${CO}/data/all`, () => {
        called = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    await client.platform.dataStatus.queueAll(CO, CN);
    expect(called).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// ApiKeys
// ---------------------------------------------------------------------------
describe("platform.apiKeys", () => {
  it("list() returns api keys", async () => {
    server.use(
      http.get(`${BASE_URL}/apiKeys`, () =>
        HttpResponse.json({
          results: [{ id: "key-1", name: "prod-key" }],
          pageNumber: 1,
          pageSize: 100,
          totalResults: 1,
        }),
      ),
    );
    const r = await client.platform.apiKeys.list();
    expect(r.results[0]?.name).toBe("prod-key");
  });

  it("create() POSTs an api key", async () => {
    let body: unknown;
    server.use(
      http.post(`${BASE_URL}/apiKeys`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ id: "key-2", name: "new-key" });
      }),
    );
    const r = await client.platform.apiKeys.create({ name: "new-key" });
    expect(r.name).toBe("new-key");
    expect((body as { name: string }).name).toBe("new-key");
  });

  it("delete() DELETEs an api key", async () => {
    server.use(
      http.delete(`${BASE_URL}/apiKeys/key-1`, () => new HttpResponse(null, { status: 204 })),
    );
    await expect(client.platform.apiKeys.delete("key-1")).resolves.toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// SyncSettings
// ---------------------------------------------------------------------------
describe("platform.syncSettings", () => {
  const settings: SyncSettings = {
    companyId: CO as SyncSettings["companyId"],
    settings: [
      {
        dataType: "invoices",
        fetchOnFirstLink: true,
        syncSchedule: 24,
        syncOrder: 1,
        syncFromUtc: "2020-01-01T00:00:00Z",
        syncFromWindow: 24,
        monthsToSync: 12,
        isLocked: false,
      },
    ],
    overridesDefaults: false,
  };

  it("get() returns sync settings", async () => {
    server.use(
      http.get(`${BASE_URL}/companies/${CO}/syncSettings`, () => HttpResponse.json(settings)),
    );
    const r = await client.platform.syncSettings.get(CO);
    expect(r.settings[0]?.dataType).toBe("invoices");
  });

  it("update() POSTs updated settings", async () => {
    let called = false;
    server.use(
      http.post(`${BASE_URL}/companies/${CO}/syncSettings`, () => {
        called = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    await client.platform.syncSettings.update(CO, settings);
    expect(called).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Platform webhooks (WebhookConsumer management — distinct from webhook handler)
// ---------------------------------------------------------------------------
describe("platform.webhooks", () => {
  const wh = (): WebhookConsumer => ({
    id: "wh-1" as WebhookConsumer["id"],
    url: "https://my.app/codat-webhook",
    status: "Active" as const,
    type: "invoices.write.successful",
  });

  it("list() returns webhook consumers", async () => {
    server.use(
      http.get(`${BASE_URL}/webhooks`, () =>
        HttpResponse.json({ results: [wh()], pageNumber: 1, pageSize: 100, totalResults: 1 }),
      ),
    );
    expect((await client.platform.webhooks.list()).results[0]?.url).toContain("my.app");
  });

  it("get() fetches single webhook", async () => {
    server.use(http.get(`${BASE_URL}/webhooks/wh-1`, () => HttpResponse.json(wh())));
    expect((await client.platform.webhooks.get("wh-1")).type).toBe("invoices.write.successful");
  });

  it("create() POSTs a webhook", async () => {
    server.use(http.post(`${BASE_URL}/webhooks`, () => HttpResponse.json(wh())));
    const r = await client.platform.webhooks.create({ url: "https://my.app/codat-webhook" });
    expect(r.status).toBe("Active");
  });

  it("delete() DELETEs a webhook", async () => {
    server.use(
      http.delete(`${BASE_URL}/webhooks/wh-1`, () => new HttpResponse(null, { status: 204 })),
    );
    await expect(client.platform.webhooks.delete("wh-1")).resolves.toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// Platform files
// ---------------------------------------------------------------------------
describe("platform.files", () => {
  it("list() returns file metadata", async () => {
    server.use(
      http.get(`${BASE_URL}/companies/${CO}/files`, () =>
        HttpResponse.json([{ fileName: "accounts.pdf", displayName: "Accounts 2024" }]),
      ),
    );
    const r = await client.platform.files.list(CO);
    expect(r[0]?.fileName).toBe("accounts.pdf");
  });

  it("upload() POSTs binary file", async () => {
    let contentTypeHeader: string | null = null;
    server.use(
      http.post(`${BASE_URL}/companies/${CO}/connections/${CN}/files`, ({ request }) => {
        contentTypeHeader = request.headers.get("content-type");
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const blob = new Blob(["fake-pdf"], { type: "application/pdf" });
    await client.platform.files.upload(CO, CN, blob, "application/pdf");
    expect(contentTypeHeader).toBe("application/pdf");
  });

  it("download() GETs file as ArrayBuffer (no date)", async () => {
    server.use(
      http.get(
        `${BASE_URL}/companies/${CO}/files/download`,
        () =>
          new HttpResponse(new Uint8Array([1, 2, 3]), {
            status: 200,
            headers: { "content-type": "application/octet-stream" },
          }),
      ),
    );
    const buf = await client.platform.files.download(CO);
    expect(buf).toBeInstanceOf(ArrayBuffer);
  });

  it("download() with date param passes it in query", async () => {
    let params: URLSearchParams | undefined;
    server.use(
      http.get(`${BASE_URL}/companies/${CO}/files/download`, ({ request }) => {
        params = new URL(request.url).searchParams;
        return new HttpResponse(new Uint8Array([1]), {
          status: 200,
          headers: { "content-type": "application/octet-stream" },
        });
      }),
    );
    await client.platform.files.download(CO, "2024-01-01");
    expect(params?.get("date")).toBe("2024-01-01");
  });
});

// ---------------------------------------------------------------------------
// Platform supplemental-data
// ---------------------------------------------------------------------------
describe("platform.supplementalData", () => {
  it("get() returns supplemental data config", async () => {
    server.use(
      http.get(
        `${BASE_URL}/companies/${CO}/connections/${CN}/data/supplementalData/configure/invoices`,
        () => HttpResponse.json({ dataType: "invoices", requiredData: {} }),
      ),
    );
    const r = await client.platform.supplementalData.get(CO, CN, "invoices");
    expect(r.dataType).toBe("invoices");
  });

  it("configure() PUTs supplemental data config", async () => {
    let called = false;
    server.use(
      http.put(
        `${BASE_URL}/companies/${CO}/connections/${CN}/data/supplementalData/configure/invoices`,
        () => {
          called = true;
          return new HttpResponse(null, { status: 204 });
        },
      ),
    );
    await client.platform.supplementalData.configure(CO, CN, "invoices", {
      dataType: "invoices",
      requiredData: {},
    });
    expect(called).toBe(true);
  });
});
