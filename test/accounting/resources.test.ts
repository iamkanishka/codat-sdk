/**
 * Parametric smoke-test sweep for all accounting resources.
 * Verifies: list(), get(), create(), update(), delete() route construction
 * and correct HTTP verb usage for every resource class.
 */
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { CodatClient } from "../../src/client";
import type {
  Account,
  Bill,
  CreditNote,
  Customer,
  JournalEntry,
  Payment,
  PushOperation,
  Supplier,
} from "../../src/types";
import { BASE_URL, TEST_API_KEY, TEST_COMPANY_ID, TEST_CONNECTION_ID, server } from "../setup";

const client = new CodatClient({ apiKey: TEST_API_KEY, baseUrl: BASE_URL, maxRetries: 0 });
const CO = TEST_COMPANY_ID;
const CN = TEST_CONNECTION_ID;

const pushOp = (dt = "invoices"): PushOperation => ({
  pushOperationKey: "key-001" as PushOperation["pushOperationKey"],
  companyId: CO as PushOperation["companyId"],
  dataConnectionId: CN as PushOperation["dataConnectionId"],
  dataType: dt,
  status: "Pending",
  requestedOnUtc: "2024-01-01T00:00:00Z",
  validation: { errors: [], warnings: [] },
  changes: [],
});

// Minimal domain fixtures
const account = (): Account => ({
  id: "acc-1",
  name: "Cash",
  type: "Asset",
  status: "Active",
  currency: "GBP",
});
const bill = (): Bill => ({
  id: "bill-1",
  status: "Open",
  issueDate: "2024-01-01",
  dueDate: "2024-02-01",
  currency: "GBP",
  totalAmount: 500,
  amountDue: 500,
});
const creditNote = (): CreditNote => ({
  id: "cn-1",
  status: "Submitted",
  issueDate: "2024-01-01",
  currency: "GBP",
  totalAmount: 100,
  remainingCredit: 100,
});
const customer = (): Customer => ({ id: "cust-1", customerName: "Acme", status: "Active" });
const journalEntry = (): JournalEntry => ({ id: "je-1", journalLines: [], postedOn: "2024-01-01" });
const payment = (): Payment => ({
  id: "pay-1",
  date: "2024-01-01",
  currency: "GBP",
  totalAmount: 100,
});
const supplier = (): Supplier => ({ id: "sup-1", supplierName: "ACME Ltd", status: "Active" });

// ---------------------------------------------------------------------------
// Accounts
// ---------------------------------------------------------------------------
describe("accounting.accounts", () => {
  it("list() GETs /companies/:id/data/accounts", async () => {
    server.use(
      http.get(`${BASE_URL}/companies/${CO}/data/accounts`, () =>
        HttpResponse.json({ results: [account()], pageNumber: 1, pageSize: 100, totalResults: 1 }),
      ),
    );
    const r = await client.accounting.accounts.list(CO);
    expect(r.results[0]?.name).toBe("Cash");
  });
  it("get() GETs /companies/:id/data/accounts/:accountId", async () => {
    server.use(
      http.get(`${BASE_URL}/companies/${CO}/data/accounts/acc-1`, () =>
        HttpResponse.json(account()),
      ),
    );
    expect((await client.accounting.accounts.get(CO, "acc-1")).id).toBe("acc-1");
  });
  it("create() POSTs to push endpoint", async () => {
    server.use(
      http.post(`${BASE_URL}/companies/${CO}/connections/${CN}/push/accounts`, () =>
        HttpResponse.json(pushOp("chartOfAccounts")),
      ),
    );
    expect((await client.accounting.accounts.create(CO, CN, { name: "New" })).status).toBe(
      "Pending",
    );
  });
  it("iterate() returns PageIterator", () => {
    expect(typeof client.accounting.accounts.iterate(CO)[Symbol.asyncIterator]).toBe("function");
  });
});

// ---------------------------------------------------------------------------
// Bills
// ---------------------------------------------------------------------------
describe("accounting.bills", () => {
  it("list() returns bills", async () => {
    server.use(
      http.get(`${BASE_URL}/companies/${CO}/data/bills`, () =>
        HttpResponse.json({ results: [bill()], pageNumber: 1, pageSize: 100, totalResults: 1 }),
      ),
    );
    expect((await client.accounting.bills.list(CO)).results[0]?.id).toBe("bill-1");
  });
  it("get() fetches single bill", async () => {
    server.use(
      http.get(`${BASE_URL}/companies/${CO}/data/bills/bill-1`, () => HttpResponse.json(bill())),
    );
    expect((await client.accounting.bills.get(CO, "bill-1")).status).toBe("Open");
  });
  it("create() POSTs bill", async () => {
    server.use(
      http.post(`${BASE_URL}/companies/${CO}/connections/${CN}/push/bills`, () =>
        HttpResponse.json(pushOp("bills")),
      ),
    );
    expect((await client.accounting.bills.create(CO, CN, { status: "Open" })).dataType).toBe(
      "bills",
    );
  });
  it("update() PUTs bill", async () => {
    server.use(
      http.put(`${BASE_URL}/companies/${CO}/connections/${CN}/push/bills/bill-1`, () =>
        HttpResponse.json(pushOp("bills")),
      ),
    );
    expect((await client.accounting.bills.update(CO, CN, "bill-1", {})).status).toBe("Pending");
  });
  it("getCreateModel() GETs model endpoint", async () => {
    server.use(
      http.get(`${BASE_URL}/companies/${CO}/connections/${CN}/push/bills/model`, () =>
        HttpResponse.json({ schema: {} }),
      ),
    );
    const m = await client.accounting.bills.getCreateModel(CO, CN);
    expect(m).toMatchObject({ schema: {} });
  });
});

// ---------------------------------------------------------------------------
// Credit notes
// ---------------------------------------------------------------------------
describe("accounting.creditNotes", () => {
  it("list() returns credit notes", async () => {
    server.use(
      http.get(`${BASE_URL}/companies/${CO}/data/creditNotes`, () =>
        HttpResponse.json({
          results: [creditNote()],
          pageNumber: 1,
          pageSize: 100,
          totalResults: 1,
        }),
      ),
    );
    expect((await client.accounting.creditNotes.list(CO)).results[0]?.id).toBe("cn-1");
  });
  it("get() fetches single credit note", async () => {
    server.use(
      http.get(`${BASE_URL}/companies/${CO}/data/creditNotes/cn-1`, () =>
        HttpResponse.json(creditNote()),
      ),
    );
    expect((await client.accounting.creditNotes.get(CO, "cn-1")).remainingCredit).toBe(100);
  });
  it("create() POSTs credit note", async () => {
    server.use(
      http.post(`${BASE_URL}/companies/${CO}/connections/${CN}/push/creditNotes`, () =>
        HttpResponse.json(pushOp("creditNotes")),
      ),
    );
    expect((await client.accounting.creditNotes.create(CO, CN, {})).dataType).toBe("creditNotes");
  });
  it("update() PUTs credit note", async () => {
    server.use(
      http.put(`${BASE_URL}/companies/${CO}/connections/${CN}/push/creditNotes/cn-1`, () =>
        HttpResponse.json(pushOp("creditNotes")),
      ),
    );
    expect((await client.accounting.creditNotes.update(CO, CN, "cn-1", {})).status).toBe("Pending");
  });
});

// ---------------------------------------------------------------------------
// Customers
// ---------------------------------------------------------------------------
describe("accounting.customers", () => {
  it("list() returns customers", async () => {
    server.use(
      http.get(`${BASE_URL}/companies/${CO}/data/customers`, () =>
        HttpResponse.json({ results: [customer()], pageNumber: 1, pageSize: 100, totalResults: 1 }),
      ),
    );
    expect((await client.accounting.customers.list(CO)).results[0]?.customerName).toBe("Acme");
  });
  it("get() fetches single customer", async () => {
    server.use(
      http.get(`${BASE_URL}/companies/${CO}/data/customers/cust-1`, () =>
        HttpResponse.json(customer()),
      ),
    );
    expect((await client.accounting.customers.get(CO, "cust-1")).status).toBe("Active");
  });
  it("create() POSTs customer", async () => {
    server.use(
      http.post(`${BASE_URL}/companies/${CO}/connections/${CN}/push/customers`, () =>
        HttpResponse.json(pushOp("customers")),
      ),
    );
    expect((await client.accounting.customers.create(CO, CN, {})).dataType).toBe("customers");
  });
  it("update() PUTs customer", async () => {
    server.use(
      http.put(`${BASE_URL}/companies/${CO}/connections/${CN}/push/customers/cust-1`, () =>
        HttpResponse.json(pushOp("customers")),
      ),
    );
    expect((await client.accounting.customers.update(CO, CN, "cust-1", {})).status).toBe("Pending");
  });
});

// ---------------------------------------------------------------------------
// Journal entries
// ---------------------------------------------------------------------------
describe("accounting.journalEntries", () => {
  it("list() returns journal entries", async () => {
    server.use(
      http.get(`${BASE_URL}/companies/${CO}/data/journalEntries`, () =>
        HttpResponse.json({
          results: [journalEntry()],
          pageNumber: 1,
          pageSize: 100,
          totalResults: 1,
        }),
      ),
    );
    expect((await client.accounting.journalEntries.list(CO)).results[0]?.id).toBe("je-1");
  });
  it("create() POSTs journal entry", async () => {
    server.use(
      http.post(`${BASE_URL}/companies/${CO}/connections/${CN}/push/journalEntries`, () =>
        HttpResponse.json(pushOp("journalEntries")),
      ),
    );
    expect((await client.accounting.journalEntries.create(CO, CN, {})).dataType).toBe(
      "journalEntries",
    );
  });
  it("deleteEntry() DELETEs journal entry and returns push operation", async () => {
    server.use(
      http.delete(`${BASE_URL}/companies/${CO}/connections/${CN}/push/journalEntries/je-1`, () =>
        HttpResponse.json(pushOp("journalEntries")),
      ),
    );
    const r = await client.accounting.journalEntries.deleteEntry(CO, CN, "je-1");
    expect(r.dataType).toBe("journalEntries");
    expect(r.status).toBe("Pending");
  });
});

// ---------------------------------------------------------------------------
// Payments
// ---------------------------------------------------------------------------
describe("accounting.payments", () => {
  it("list() returns payments", async () => {
    server.use(
      http.get(`${BASE_URL}/companies/${CO}/data/payments`, () =>
        HttpResponse.json({ results: [payment()], pageNumber: 1, pageSize: 100, totalResults: 1 }),
      ),
    );
    expect((await client.accounting.payments.list(CO)).results[0]?.id).toBe("pay-1");
  });
  it("get() fetches single payment", async () => {
    server.use(
      http.get(`${BASE_URL}/companies/${CO}/data/payments/pay-1`, () =>
        HttpResponse.json(payment()),
      ),
    );
    expect((await client.accounting.payments.get(CO, "pay-1")).currency).toBe("GBP");
  });
  it("create() POSTs payment", async () => {
    server.use(
      http.post(`${BASE_URL}/companies/${CO}/connections/${CN}/push/payments`, () =>
        HttpResponse.json(pushOp("payments")),
      ),
    );
    expect((await client.accounting.payments.create(CO, CN, {})).dataType).toBe("payments");
  });
});

// ---------------------------------------------------------------------------
// Suppliers
// ---------------------------------------------------------------------------
describe("accounting.suppliers", () => {
  it("list() returns suppliers", async () => {
    server.use(
      http.get(`${BASE_URL}/companies/${CO}/data/suppliers`, () =>
        HttpResponse.json({ results: [supplier()], pageNumber: 1, pageSize: 100, totalResults: 1 }),
      ),
    );
    expect((await client.accounting.suppliers.list(CO)).results[0]?.supplierName).toBe("ACME Ltd");
  });
  it("create() POSTs supplier", async () => {
    server.use(
      http.post(`${BASE_URL}/companies/${CO}/connections/${CN}/push/suppliers`, () =>
        HttpResponse.json(pushOp("suppliers")),
      ),
    );
    expect((await client.accounting.suppliers.create(CO, CN, {})).dataType).toBe("suppliers");
  });
  it("update() PUTs supplier", async () => {
    server.use(
      http.put(`${BASE_URL}/companies/${CO}/connections/${CN}/push/suppliers/sup-1`, () =>
        HttpResponse.json(pushOp("suppliers")),
      ),
    );
    expect((await client.accounting.suppliers.update(CO, CN, "sup-1", {})).status).toBe("Pending");
  });
});

// ---------------------------------------------------------------------------
// company-info (read-only resource)
// ---------------------------------------------------------------------------
describe("accounting.companyInfo", () => {
  it("get() GETs company info", async () => {
    server.use(
      http.get(`${BASE_URL}/companies/${CO}/data/info`, () =>
        HttpResponse.json({ companyName: "Acme Corp", currency: "GBP" }),
      ),
    );
    const info = await client.accounting.companyInfo.get(CO);
    expect(info).toMatchObject({ companyName: "Acme Corp" });
  });
});

// ---------------------------------------------------------------------------
// tax-rates (read-only)
// ---------------------------------------------------------------------------
describe("accounting.taxRates", () => {
  it("list() GETs /data/taxRates", async () => {
    server.use(
      http.get(`${BASE_URL}/companies/${CO}/data/taxRates`, () =>
        HttpResponse.json({
          results: [{ id: "tr-1", name: "Standard", effectiveTaxRate: 20 }],
          pageNumber: 1,
          pageSize: 100,
          totalResults: 1,
        }),
      ),
    );
    const r = await client.accounting.taxRates.list(CO);
    expect(r.results[0]?.name).toBe("Standard");
  });
  it("get() GETs single tax rate", async () => {
    server.use(
      http.get(`${BASE_URL}/companies/${CO}/data/taxRates/tr-1`, () =>
        HttpResponse.json({ id: "tr-1", name: "Standard", effectiveTaxRate: 20 }),
      ),
    );
    expect((await client.accounting.taxRates.get(CO, "tr-1")).name).toBe("Standard");
  });
});

// ---------------------------------------------------------------------------
// tracking-categories (read-only)
// ---------------------------------------------------------------------------
describe("accounting.trackingCategories", () => {
  it("list() GETs /data/trackingCategories", async () => {
    server.use(
      http.get(`${BASE_URL}/companies/${CO}/data/trackingCategories`, () =>
        HttpResponse.json({
          results: [{ id: "tc-1", name: "Marketing" }],
          pageNumber: 1,
          pageSize: 100,
          totalResults: 1,
        }),
      ),
    );
    const r = await client.accounting.trackingCategories.list(CO);
    expect(r.results[0]?.name).toBe("Marketing");
  });
});

// ---------------------------------------------------------------------------
// bank-accounts
// ---------------------------------------------------------------------------
describe("accounting.bankAccounts", () => {
  it("list() GETs /data/bankAccounts", async () => {
    server.use(
      http.get(`${BASE_URL}/companies/${CO}/data/bankAccounts`, () =>
        HttpResponse.json({
          results: [{ id: "ba-1", accountName: "Checking" }],
          pageNumber: 1,
          pageSize: 100,
          totalResults: 1,
        }),
      ),
    );
    const r = await client.accounting.bankAccounts.list(CO);
    expect(r.results[0]?.accountName).toBe("Checking");
  });
  it("get() GETs single bank account", async () => {
    server.use(
      http.get(`${BASE_URL}/companies/${CO}/data/bankAccounts/ba-1`, () =>
        HttpResponse.json({ id: "ba-1", accountName: "Checking" }),
      ),
    );
    expect((await client.accounting.bankAccounts.get(CO, "ba-1")).id).toBe("ba-1");
  });
  it("create() POSTs bank account", async () => {
    server.use(
      http.post(`${BASE_URL}/companies/${CO}/connections/${CN}/push/bankAccounts`, () =>
        HttpResponse.json(pushOp("bankAccounts")),
      ),
    );
    expect((await client.accounting.bankAccounts.create(CO, CN, {})).dataType).toBe("bankAccounts");
  });
});

// ---------------------------------------------------------------------------
// invoice iterate() end-to-end coverage for base resource.httpIterate
// ---------------------------------------------------------------------------
describe("httpIterate base helper", () => {
  it("iterate() on accounts streams items via PageIterator", async () => {
    let page = 0;
    server.use(
      http.get(
        new RegExp(`${BASE_URL.replace(/\./g, "\\.")}/companies/${CO}/data/accounts`),
        ({ request }) => {
          page++;
          const p = new URL(request.url).searchParams.get("pageNumber") ?? "1";
          if (p === "1")
            return HttpResponse.json({
              results: [account()],
              pageNumber: 1,
              pageSize: 1,
              totalResults: 2,
            });
          return HttpResponse.json({
            results: [{ ...account(), id: "acc-2" }],
            pageNumber: 2,
            pageSize: 1,
            totalResults: 2,
          });
        },
      ),
    );
    const ids: string[] = [];
    for await (const a of client.accounting.accounts.iterate(CO)) ids.push(a.id);
    expect(ids).toEqual(["acc-1", "acc-2"]);
    expect(page).toBe(2);
  });
});

// ---------------------------------------------------------------------------
// Financial statements
// ---------------------------------------------------------------------------
describe("accounting.financialStatements", () => {
  it("getBalanceSheet() GETs balance sheet", async () => {
    server.use(
      http.get(`${BASE_URL}/companies/${CO}/data/financials/balanceSheet`, () =>
        HttpResponse.json({ reports: [], currency: "GBP" }),
      ),
    );
    const r = await client.accounting.financialStatements.getBalanceSheet(CO);
    expect(r).toMatchObject({ currency: "GBP" });
  });

  it("getProfitAndLoss() GETs P&L", async () => {
    server.use(
      http.get(`${BASE_URL}/companies/${CO}/data/financials/profitAndLoss`, () =>
        HttpResponse.json({ reports: [], currency: "GBP" }),
      ),
    );
    const r = await client.accounting.financialStatements.getProfitAndLoss(CO);
    expect(r).toMatchObject({ currency: "GBP" });
  });

  it("getCashFlowStatement() GETs cash flow", async () => {
    server.use(
      http.get(`${BASE_URL}/companies/${CO}/data/financials/cashFlowStatement`, () =>
        HttpResponse.json({ reports: [], currency: "GBP" }),
      ),
    );
    const r = await client.accounting.financialStatements.getCashFlowStatement(CO);
    expect(r).toMatchObject({ currency: "GBP" });
  });

  it("forwards period params in query string", async () => {
    let params: URLSearchParams | undefined;
    server.use(
      http.get(
        new RegExp(
          `${BASE_URL.replace(/\./g, "\\.")}/companies/${CO}/data/financials/balanceSheet`,
        ),
        ({ request }) => {
          params = new URL(request.url).searchParams;
          return HttpResponse.json({ reports: [], currency: "GBP" });
        },
      ),
    );
    await client.accounting.financialStatements.getBalanceSheet(CO, {
      periodLength: 3,
      periodsToCompare: 4,
      startMonth: "2024-01",
    });
    expect(params?.get("periodLength")).toBe("3");
    expect(params?.get("periodsToCompare")).toBe("4");
    expect(params?.get("startMonth")).toBe("2024-01");
  });
});

// ---------------------------------------------------------------------------
// Items
// ---------------------------------------------------------------------------
describe("accounting.items", () => {
  it("list() returns items", async () => {
    server.use(
      http.get(`${BASE_URL}/companies/${CO}/data/items`, () =>
        HttpResponse.json({
          results: [{ id: "item-1", name: "Widget" }],
          pageNumber: 1,
          pageSize: 100,
          totalResults: 1,
        }),
      ),
    );
    expect((await client.accounting.items.list(CO)).results[0]?.name).toBe("Widget");
  });
  it("get() fetches single item", async () => {
    server.use(
      http.get(`${BASE_URL}/companies/${CO}/data/items/item-1`, () =>
        HttpResponse.json({ id: "item-1", name: "Widget" }),
      ),
    );
    expect((await client.accounting.items.get(CO, "item-1")).id).toBe("item-1");
  });
  it("create() POSTs item", async () => {
    server.use(
      http.post(`${BASE_URL}/companies/${CO}/connections/${CN}/push/items`, () =>
        HttpResponse.json(pushOp("items")),
      ),
    );
    expect((await client.accounting.items.create(CO, CN, { name: "New" })).dataType).toBe("items");
  });
  it("iterate() returns PageIterator", () => {
    expect(typeof client.accounting.items.iterate(CO)[Symbol.asyncIterator]).toBe("function");
  });
});

// ---------------------------------------------------------------------------
// Purchase orders
// ---------------------------------------------------------------------------
describe("accounting.purchaseOrders", () => {
  it("list() returns purchase orders", async () => {
    server.use(
      http.get(`${BASE_URL}/companies/${CO}/data/purchaseOrders`, () =>
        HttpResponse.json({
          results: [{ id: "po-1", status: "Open" }],
          pageNumber: 1,
          pageSize: 100,
          totalResults: 1,
        }),
      ),
    );
    expect((await client.accounting.purchaseOrders.list(CO)).results[0]?.id).toBe("po-1");
  });
  it("get() fetches single purchase order", async () => {
    server.use(
      http.get(`${BASE_URL}/companies/${CO}/data/purchaseOrders/po-1`, () =>
        HttpResponse.json({ id: "po-1", status: "Open" }),
      ),
    );
    expect((await client.accounting.purchaseOrders.get(CO, "po-1")).status).toBe("Open");
  });
  it("create() POSTs purchase order", async () => {
    server.use(
      http.post(`${BASE_URL}/companies/${CO}/connections/${CN}/push/purchaseOrders`, () =>
        HttpResponse.json(pushOp("purchaseOrders")),
      ),
    );
    expect((await client.accounting.purchaseOrders.create(CO, CN, {})).dataType).toBe(
      "purchaseOrders",
    );
  });
  it("update() PUTs purchase order", async () => {
    server.use(
      http.put(`${BASE_URL}/companies/${CO}/connections/${CN}/push/purchaseOrders/po-1`, () =>
        HttpResponse.json(pushOp("purchaseOrders")),
      ),
    );
    expect((await client.accounting.purchaseOrders.update(CO, CN, "po-1", {})).status).toBe(
      "Pending",
    );
  });
  it("iterate() returns PageIterator", () => {
    expect(typeof client.accounting.purchaseOrders.iterate(CO)[Symbol.asyncIterator]).toBe(
      "function",
    );
  });
});

// ---------------------------------------------------------------------------
// BankAccounts — missing methods
// ---------------------------------------------------------------------------
describe("accounting.bankAccounts — extended", () => {
  it("listTransactions() GETs bank transactions for account", async () => {
    server.use(
      http.get(`${BASE_URL}/companies/${CO}/data/bankAccounts/ba-1/bankTransactions`, () =>
        HttpResponse.json({
          results: [{ id: "tx-1", amount: 100 }],
          pageNumber: 1,
          pageSize: 100,
          totalResults: 1,
        }),
      ),
    );
    expect((await client.accounting.bankAccounts.listTransactions(CO, "ba-1")).results[0]?.id).toBe(
      "tx-1",
    );
  });
  it("createTransactions() POSTs bank transactions", async () => {
    server.use(
      http.post(
        `${BASE_URL}/companies/${CO}/connections/${CN}/push/bankAccounts/ba-1/bankTransactions`,
        () => HttpResponse.json(pushOp("bankTransactions")),
      ),
    );
    const r = await client.accounting.bankAccounts.createTransactions(CO, CN, "ba-1", [
      { amount: 100 },
    ]);
    expect(r.dataType).toBe("bankTransactions");
  });
});

// ---------------------------------------------------------------------------
// TrackingCategories — missing get()
// ---------------------------------------------------------------------------
describe("accounting.trackingCategories — extended", () => {
  it("get() fetches single tracking category", async () => {
    server.use(
      http.get(`${BASE_URL}/companies/${CO}/data/trackingCategories/tc-1`, () =>
        HttpResponse.json({ id: "tc-1", name: "Marketing" }),
      ),
    );
    expect((await client.accounting.trackingCategories.get(CO, "tc-1")).id).toBe("tc-1");
  });
  it("iterate() returns PageIterator", () => {
    expect(typeof client.accounting.trackingCategories.iterate(CO)[Symbol.asyncIterator]).toBe(
      "function",
    );
  });
});
