import type { PageIterator } from "../pagination";
import { Resource } from "../resource";
import type {
  CompanyId,
  ConnectionId,
  ExpenseSync,
  ExpenseTransaction,
  PageOpts,
  PaginatedResponse,
  SyncId,
} from "../types";

export interface SyncTransactionsResult {
  syncId: SyncId;
  dataType: string;
}

export class ExpensesSync extends Resource {
  async getLastSync(companyId: CompanyId | string, signal?: AbortSignal): Promise<ExpenseSync> {
    const { data } = await super.httpGet<ExpenseSync>(
      `/companies/${companyId}/sync/expenses/syncs/lastSuccessful/status`,
      undefined,
      signal,
    );
    return data;
  }
  async listSyncs(
    companyId: CompanyId | string,
    opts: PageOpts = {},
  ): Promise<PaginatedResponse<ExpenseSync>> {
    return this.listPage<ExpenseSync>(`/companies/${companyId}/sync/expenses/syncs`, opts);
  }
  async initiateSync(companyId: CompanyId | string, signal?: AbortSignal): Promise<ExpenseSync> {
    const { data } = await super.post<ExpenseSync>(
      `/companies/${companyId}/sync/expenses/syncs`,
      undefined,
      signal,
    );
    return data;
  }
}

export class ExpenseTransactions extends Resource {
  async create(
    companyId: CompanyId | string,
    connectionId: ConnectionId | string,
    transactions: ExpenseTransaction[],
    signal?: AbortSignal,
  ): Promise<SyncTransactionsResult> {
    const { data } = await super.post<SyncTransactionsResult>(
      `/companies/${companyId}/sync/expenses/transactions`,
      { transactions },
      signal,
    );
    return data;
  }
  async listBySync(
    companyId: CompanyId | string,
    syncId: SyncId | string,
    opts: PageOpts = {},
  ): Promise<PaginatedResponse<ExpenseTransaction>> {
    return this.listPage<ExpenseTransaction>(
      `/companies/${companyId}/sync/expenses/syncs/${syncId}/transactions`,
      opts,
    );
  }
  iterate(
    companyId: CompanyId | string,
    syncId: SyncId | string,
    opts: PageOpts = {},
  ): PageIterator<ExpenseTransaction> {
    return super.httpIterate<ExpenseTransaction>(
      `/companies/${companyId}/sync/expenses/syncs/${syncId}/transactions`,
      opts,
    );
  }
}

export class ExpenseMappings extends Resource {
  async get(companyId: CompanyId | string, signal?: AbortSignal): Promise<Record<string, unknown>> {
    const { data } = await super.httpGet(
      `/companies/${companyId}/sync/expenses/mappingOptions`,
      undefined,
      signal,
    );
    return data as Record<string, unknown>;
  }
}
