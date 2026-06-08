import type { PageIterator } from "../pagination";
import { Resource } from "../resource";
import type {
  BankFeedSourceAccount,
  BankFeedTransaction,
  CompanyId,
  ConnectionId,
  PageOpts,
  PaginatedResponse,
  PushOperation,
} from "../types";

export class SourceAccounts extends Resource {
  async list(
    companyId: CompanyId | string,
    connectionId: ConnectionId | string,
    opts: PageOpts = {},
  ): Promise<PaginatedResponse<BankFeedSourceAccount>> {
    return this.listPage<BankFeedSourceAccount>(
      `/companies/${companyId}/connections/${connectionId}/connectionInfo/bankFeedAccounts`,
      opts,
    );
  }
  iterate(
    companyId: CompanyId | string,
    connectionId: ConnectionId | string,
    opts: PageOpts = {},
  ): PageIterator<BankFeedSourceAccount> {
    return super.httpIterate<BankFeedSourceAccount>(
      `/companies/${companyId}/connections/${connectionId}/connectionInfo/bankFeedAccounts`,
      opts,
    );
  }
  async create(
    companyId: CompanyId | string,
    connectionId: ConnectionId | string,
    account: Partial<BankFeedSourceAccount>,
    signal?: AbortSignal,
  ): Promise<BankFeedSourceAccount> {
    const { data } = await super.post<BankFeedSourceAccount>(
      `/companies/${companyId}/connections/${connectionId}/connectionInfo/bankFeedAccounts`,
      account,
      signal,
    );
    return data;
  }
  async updateBatch(
    companyId: CompanyId | string,
    connectionId: ConnectionId | string,
    accounts: BankFeedSourceAccount[],
    signal?: AbortSignal,
  ): Promise<BankFeedSourceAccount[]> {
    const { data } = await super.put<BankFeedSourceAccount[]>(
      `/companies/${companyId}/connections/${connectionId}/connectionInfo/bankFeedAccounts`,
      accounts,
      signal,
    );
    return data;
  }
}

export class BankFeedTransactions extends Resource {
  async create(
    companyId: CompanyId | string,
    connectionId: ConnectionId | string,
    accountId: string,
    transactions: BankFeedTransaction[],
    signal?: AbortSignal,
  ): Promise<PushOperation> {
    const { data } = await super.post<PushOperation>(
      `/companies/${companyId}/connections/${connectionId}/push/bankAccounts/${accountId}/bankTransactions`,
      { transactions },
      signal,
    );
    return data;
  }
}
