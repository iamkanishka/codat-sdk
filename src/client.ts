// Accounting
import { Accounts } from "./accounting/accounts";
import { BankAccounts } from "./accounting/bank-accounts";
import { Bills } from "./accounting/bills";
import { CompanyInfoResource } from "./accounting/company-info";
import { CreditNotes } from "./accounting/credit-notes";
import { Customers } from "./accounting/customers";
import { FinancialStatements } from "./accounting/financial-statements";
import { Invoices } from "./accounting/invoices";
import { Items } from "./accounting/items";
import { JournalEntries } from "./accounting/journal-entries";
import { Payments } from "./accounting/payments";
import { PurchaseOrders } from "./accounting/purchase-orders";
import { Suppliers } from "./accounting/suppliers";
import { TaxRates } from "./accounting/tax-rates";
import { TrackingCategories } from "./accounting/tracking-categories";
// Bank Feeds
import { BankFeedTransactions, SourceAccounts } from "./bank-feeds/index";
// Bill Pay
import { BillPayBills, BillPayPayments, BillPaySuppliers } from "./bill-pay/index";
import { resolveConfig, type CodatConfig, type CodatConfigInput } from "./config";
// Expenses
import { ExpenseMappings, ExpensesSync, ExpenseTransactions } from "./expenses/index";
// Lending
import {
  AccountsPayable,
  AccountsReceivable,
  DataIntegrity,
  ExcelReports,
  LendingBanking,
  LendingFinancials,
} from "./lending/index";
// Platform
import { ApiKeys } from "./platform/api-keys";
import { Companies } from "./platform/companies";
import { Connections } from "./platform/connections";
import { DataStatus } from "./platform/data-status";
import { Files } from "./platform/files";
import { PushOperations } from "./platform/push-operations";
import { SupplementalData } from "./platform/supplemental-data";
import { SyncSettingsResource } from "./platform/sync-settings";
import { Webhooks } from "./platform/webhooks";

// ---------------------------------------------------------------------------
// Namespace interfaces
// ---------------------------------------------------------------------------

export interface PlatformNamespace {
  readonly apiKeys: ApiKeys;
  readonly companies: Companies;
  readonly connections: Connections;
  readonly dataStatus: DataStatus;
  readonly files: Files;
  readonly pushOperations: PushOperations;
  readonly supplementalData: SupplementalData;
  readonly syncSettings: SyncSettingsResource;
  readonly webhooks: Webhooks;
}

export interface AccountingNamespace {
  readonly accounts: Accounts;
  readonly bankAccounts: BankAccounts;
  readonly bills: Bills;
  readonly companyInfo: CompanyInfoResource;
  readonly creditNotes: CreditNotes;
  readonly customers: Customers;
  readonly financialStatements: FinancialStatements;
  readonly invoices: Invoices;
  readonly items: Items;
  readonly journalEntries: JournalEntries;
  readonly payments: Payments;
  readonly purchaseOrders: PurchaseOrders;
  readonly suppliers: Suppliers;
  readonly taxRates: TaxRates;
  readonly trackingCategories: TrackingCategories;
}

export interface BankFeedsNamespace {
  readonly sourceAccounts: SourceAccounts;
  readonly transactions: BankFeedTransactions;
}

export interface LendingNamespace {
  readonly accountsReceivable: AccountsReceivable;
  readonly accountsPayable: AccountsPayable;
  readonly banking: LendingBanking;
  readonly financials: LendingFinancials;
  readonly dataIntegrity: DataIntegrity;
  readonly excelReports: ExcelReports;
}

export interface ExpensesNamespace {
  readonly sync: ExpensesSync;
  readonly transactions: ExpenseTransactions;
  readonly mappings: ExpenseMappings;
}

export interface BillPayNamespace {
  readonly bills: BillPayBills;
  readonly suppliers: BillPaySuppliers;
  readonly payments: BillPayPayments;
}

// ---------------------------------------------------------------------------
// CodatClient
// ---------------------------------------------------------------------------

/**
 * The main entry point for all Codat API operations.
 *
 * ## Quick Start
 *
 * ```ts
 * import { CodatClient } from "@codat/api-client";
 *
 * const client = new CodatClient({ apiKey: "your-api-key" });
 *
 * // List companies
 * const { results } = await client.platform.companies.list();
 *
 * // Stream all invoices
 * for await (const invoice of client.accounting.invoices.iterate(companyId)) {
 *   console.log(invoice.status, invoice.amountDue);
 * }
 *
 * // Create an invoice and wait for it to complete
 * const pushOp = await client.accounting.invoices.create(companyId, connectionId, {
 *   status: "Draft",
 *   issueDate: "2024-01-01",
 *   lineItems: [{ description: "Consulting", unitAmount: 1000, quantity: 1 }],
 * });
 *
 * const completed = await client.platform.pushOperations.pollUntilDone(
 *   companyId,
 *   pushOp.pushOperationKey,
 * );
 * console.log("Created invoice ID:", completed.data?.id);
 * ```
 */
export class CodatClient {
  readonly #config: CodatConfig;

  /** Platform management: companies, connections, API keys, webhooks, etc. */
  readonly platform: PlatformNamespace;

  /** Accounting data: invoices, bills, customers, bank accounts, financial reports, etc. */
  readonly accounting: AccountingNamespace;

  /** Bank Feeds: source accounts and bank feed transactions. */
  readonly bankFeeds: BankFeedsNamespace;

  /** Lending: accounts receivable/payable, banking data, financial statements, data integrity. */
  readonly lending: LendingNamespace;

  /** Expenses: sync operations and expense transaction management. */
  readonly expenses: ExpensesNamespace;

  /** Bill Pay: bills, suppliers, and payment management. */
  readonly billPay: BillPayNamespace;

  constructor(config: CodatConfigInput = {}) {
    this.#config = resolveConfig(config);

    this.platform = {
      apiKeys: new ApiKeys(this.#config),
      companies: new Companies(this.#config),
      connections: new Connections(this.#config),
      dataStatus: new DataStatus(this.#config),
      files: new Files(this.#config),
      pushOperations: new PushOperations(this.#config),
      supplementalData: new SupplementalData(this.#config),
      syncSettings: new SyncSettingsResource(this.#config),
      webhooks: new Webhooks(this.#config),
    };

    this.accounting = {
      accounts: new Accounts(this.#config),
      bankAccounts: new BankAccounts(this.#config),
      bills: new Bills(this.#config),
      companyInfo: new CompanyInfoResource(this.#config),
      creditNotes: new CreditNotes(this.#config),
      customers: new Customers(this.#config),
      financialStatements: new FinancialStatements(this.#config),
      invoices: new Invoices(this.#config),
      items: new Items(this.#config),
      journalEntries: new JournalEntries(this.#config),
      payments: new Payments(this.#config),
      purchaseOrders: new PurchaseOrders(this.#config),
      suppliers: new Suppliers(this.#config),
      taxRates: new TaxRates(this.#config),
      trackingCategories: new TrackingCategories(this.#config),
    };

    this.bankFeeds = {
      sourceAccounts: new SourceAccounts(this.#config),
      transactions: new BankFeedTransactions(this.#config),
    };

    this.lending = {
      accountsReceivable: new AccountsReceivable(this.#config),
      accountsPayable: new AccountsPayable(this.#config),
      banking: new LendingBanking(this.#config),
      financials: new LendingFinancials(this.#config),
      dataIntegrity: new DataIntegrity(this.#config),
      excelReports: new ExcelReports(this.#config),
    };

    this.expenses = {
      sync: new ExpensesSync(this.#config),
      transactions: new ExpenseTransactions(this.#config),
      mappings: new ExpenseMappings(this.#config),
    };

    this.billPay = {
      bills: new BillPayBills(this.#config),
      suppliers: new BillPaySuppliers(this.#config),
      payments: new BillPayPayments(this.#config),
    };
  }

  /**
   * Returns the resolved configuration (API key redacted).
   * Useful for debugging.
   */
  getConfig(): Omit<CodatConfig, "apiKey" | "fetch"> & { apiKey: "***" } {
    const { fetch: _fetch, apiKey: _key, ...rest } = this.#config;
    return { ...rest, apiKey: "***" };
  }

  /**
   * Creates a new `CodatClient` with the given config overrides.
   * Useful for per-request configuration (e.g. different timeouts).
   */
  withConfig(overrides: Partial<CodatConfigInput>): CodatClient {
    return new CodatClient({ ...this.#config, ...overrides });
  }
}
