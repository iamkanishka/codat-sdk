import type { PageIterator } from "../pagination";
import { Resource } from "../resource";
import type {
  CompanyId,
  FinancialStatement,
  FinancialStatementPeriodOpts,
  PageOpts,
  PaginatedResponse,
} from "../types";

export class AccountsReceivable extends Resource {
  async listCustomers(
    companyId: CompanyId | string,
    opts: PageOpts = {},
  ): Promise<PaginatedResponse<Record<string, unknown>>> {
    return this.listPage(`/lending/companies/${companyId}/accountsReceivable/customers`, opts);
  }
  async listInvoices(
    companyId: CompanyId | string,
    opts: PageOpts = {},
  ): Promise<PaginatedResponse<Record<string, unknown>>> {
    return this.listPage(`/lending/companies/${companyId}/accountsReceivable/invoices`, opts);
  }
  async getAgingReport(
    companyId: CompanyId | string,
    signal?: AbortSignal,
  ): Promise<Record<string, unknown>> {
    const { data } = await super.httpGet(
      `/lending/companies/${companyId}/accountsReceivable/reports/agedDebtors`,
      undefined,
      signal,
    );
    return data as Record<string, unknown>;
  }
}

export class AccountsPayable extends Resource {
  async listSuppliers(
    companyId: CompanyId | string,
    opts: PageOpts = {},
  ): Promise<PaginatedResponse<Record<string, unknown>>> {
    return this.listPage(`/lending/companies/${companyId}/accountsPayable/suppliers`, opts);
  }
  async listBills(
    companyId: CompanyId | string,
    opts: PageOpts = {},
  ): Promise<PaginatedResponse<Record<string, unknown>>> {
    return this.listPage(`/lending/companies/${companyId}/accountsPayable/bills`, opts);
  }
  async getAgingReport(
    companyId: CompanyId | string,
    signal?: AbortSignal,
  ): Promise<Record<string, unknown>> {
    const { data } = await super.httpGet(
      `/lending/companies/${companyId}/accountsPayable/reports/agedCreditors`,
      undefined,
      signal,
    );
    return data as Record<string, unknown>;
  }
}

export class LendingBanking extends Resource {
  async listAccounts(
    companyId: CompanyId | string,
    opts: PageOpts = {},
  ): Promise<PaginatedResponse<Record<string, unknown>>> {
    return this.listPage(`/lending/companies/${companyId}/banking/accounts`, opts);
  }
  async listTransactions(
    companyId: CompanyId | string,
    opts: PageOpts = {},
  ): Promise<PaginatedResponse<Record<string, unknown>>> {
    return this.listPage(`/lending/companies/${companyId}/banking/transactions`, opts);
  }
  iterateTransactions(
    companyId: CompanyId | string,
    opts: PageOpts = {},
  ): PageIterator<Record<string, unknown>> {
    return super.httpIterate(`/lending/companies/${companyId}/banking/transactions`, opts);
  }
}

export class LendingFinancials extends Resource {
  private params(opts: FinancialStatementPeriodOpts = {}) {
    return {
      periodLength: opts.periodLength ?? 1,
      periodsToCompare: opts.periodsToCompare ?? 12,
      ...(opts.startMonth != null && { startMonth: opts.startMonth }),
    };
  }
  async getBalanceSheet(
    companyId: CompanyId | string,
    opts?: FinancialStatementPeriodOpts,
    signal?: AbortSignal,
  ): Promise<FinancialStatement> {
    const { data } = await super.httpGet<FinancialStatement>(
      `/lending/companies/${companyId}/financialStatements/balanceSheet`,
      this.params(opts),
      signal,
    );
    return data;
  }
  async getProfitAndLoss(
    companyId: CompanyId | string,
    opts?: FinancialStatementPeriodOpts,
    signal?: AbortSignal,
  ): Promise<FinancialStatement> {
    const { data } = await super.httpGet<FinancialStatement>(
      `/lending/companies/${companyId}/financialStatements/profitAndLoss`,
      this.params(opts),
      signal,
    );
    return data;
  }
}

export class DataIntegrity extends Resource {
  async getStatus(
    companyId: CompanyId | string,
    dataType: string,
    signal?: AbortSignal,
  ): Promise<Record<string, unknown>> {
    const { data } = await super.httpGet(
      `/lending/companies/${companyId}/dataIntegrity/status/${dataType}`,
      undefined,
      signal,
    );
    return data as Record<string, unknown>;
  }
  async listMatches(
    companyId: CompanyId | string,
    dataType: string,
    opts: PageOpts = {},
  ): Promise<PaginatedResponse<Record<string, unknown>>> {
    return this.listPage(`/lending/companies/${companyId}/dataIntegrity/matches/${dataType}`, opts);
  }
}

export class ExcelReports extends Resource {
  async generate(
    companyId: CompanyId | string,
    reportType: string,
    signal?: AbortSignal,
  ): Promise<void> {
    await super.post(`/companies/${companyId}/reports/excel`, { reportType }, signal);
  }
  async download(
    companyId: CompanyId | string,
    reportType: string,
    signal?: AbortSignal,
  ): Promise<ArrayBuffer> {
    const { data } = await super.getBinary(
      `/companies/${companyId}/reports/excel/download?reportType=${reportType}`,
      signal,
    );
    return data;
  }
}
