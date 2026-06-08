import { Resource } from "../resource";
import type { CompanyId, FinancialStatement, FinancialStatementPeriodOpts } from "../types";

export class FinancialStatements extends Resource {
  private params(opts: FinancialStatementPeriodOpts = {}) {
    return {
      periodLength: opts.periodLength ?? 1,
      periodsToCompare: opts.periodsToCompare ?? 12,
      ...(opts.startMonth != null && { startMonth: opts.startMonth }),
    };
  }

  async getBalanceSheet(
    companyId: CompanyId | string,
    opts: FinancialStatementPeriodOpts = {},
    signal?: AbortSignal,
  ): Promise<FinancialStatement> {
    const { data } = await super.httpGet<FinancialStatement>(
      `/companies/${companyId}/data/financials/balanceSheet`,
      this.params(opts),
      signal,
    );
    return data;
  }

  async getProfitAndLoss(
    companyId: CompanyId | string,
    opts: FinancialStatementPeriodOpts = {},
    signal?: AbortSignal,
  ): Promise<FinancialStatement> {
    const { data } = await super.httpGet<FinancialStatement>(
      `/companies/${companyId}/data/financials/profitAndLoss`,
      this.params(opts),
      signal,
    );
    return data;
  }

  async getCashFlowStatement(
    companyId: CompanyId | string,
    opts: FinancialStatementPeriodOpts = {},
    signal?: AbortSignal,
  ): Promise<FinancialStatement> {
    const { data } = await super.httpGet<FinancialStatement>(
      `/companies/${companyId}/data/financials/cashFlowStatement`,
      this.params(opts),
      signal,
    );
    return data;
  }
}
