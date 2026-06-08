import type { PageIterator } from "../pagination";
import { Resource } from "../resource";
import type {
  BankAccount,
  BankTransaction,
  CompanyId,
  ConnectionId,
  PageOpts,
  PaginatedResponse,
  PushOperation,
} from "../types";

export class BankAccounts extends Resource {
  async list(
    companyId: CompanyId | string,
    opts: PageOpts = {},
  ): Promise<PaginatedResponse<BankAccount>> {
    return this.listPage<BankAccount>(`/companies/${companyId}/data/bankAccounts`, opts);
  }
  iterate(companyId: CompanyId | string, opts: PageOpts = {}): PageIterator<BankAccount> {
    return super.httpIterate<BankAccount>(`/companies/${companyId}/data/bankAccounts`, opts);
  }
  async get(
    companyId: CompanyId | string,
    accountId: string,
    signal?: AbortSignal,
  ): Promise<BankAccount> {
    const { data } = await super.httpGet<BankAccount>(
      `/companies/${companyId}/data/bankAccounts/${accountId}`,
      undefined,
      signal,
    );
    return data;
  }
  async create(
    companyId: CompanyId | string,
    connectionId: ConnectionId | string,
    account: Partial<BankAccount>,
    signal?: AbortSignal,
  ): Promise<PushOperation> {
    const { data } = await super.post<PushOperation>(
      `/companies/${companyId}/connections/${connectionId}/push/bankAccounts`,
      account,
      signal,
    );
    return data;
  }
  async listTransactions(
    companyId: CompanyId | string,
    accountId: string,
    opts: PageOpts = {},
  ): Promise<PaginatedResponse<BankTransaction>> {
    return this.listPage<BankTransaction>(
      `/companies/${companyId}/data/bankAccounts/${accountId}/bankTransactions`,
      opts,
    );
  }
  async createTransactions(
    companyId: CompanyId | string,
    connectionId: ConnectionId | string,
    accountId: string,
    transactions: Partial<BankTransaction>[],
    signal?: AbortSignal,
  ): Promise<PushOperation> {
    const { data } = await super.post<PushOperation>(
      `/companies/${companyId}/connections/${connectionId}/push/bankAccounts/${accountId}/bankTransactions`,
      { contractVersion: 2, transactions },
      signal,
    );
    return data;
  }
}
