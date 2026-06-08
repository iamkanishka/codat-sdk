import type { PageIterator } from "../pagination";
import { Resource } from "../resource";
import type {
  Account,
  CompanyId,
  ConnectionId,
  PageOpts,
  PaginatedResponse,
  PushOperation,
} from "../types";

export class Accounts extends Resource {
  async list(
    companyId: CompanyId | string,
    opts: PageOpts = {},
  ): Promise<PaginatedResponse<Account>> {
    return this.listPage<Account>(`/companies/${companyId}/data/accounts`, opts);
  }
  iterate(companyId: CompanyId | string, opts: PageOpts = {}): PageIterator<Account> {
    return super.httpIterate<Account>(`/companies/${companyId}/data/accounts`, opts);
  }
  async get(
    companyId: CompanyId | string,
    accountId: string,
    signal?: AbortSignal,
  ): Promise<Account> {
    const { data } = await super.httpGet<Account>(
      `/companies/${companyId}/data/accounts/${accountId}`,
      undefined,
      signal,
    );
    return data;
  }
  async create(
    companyId: CompanyId | string,
    connectionId: ConnectionId | string,
    account: Partial<Account>,
    signal?: AbortSignal,
  ): Promise<PushOperation> {
    const { data } = await super.post<PushOperation>(
      `/companies/${companyId}/connections/${connectionId}/push/accounts`,
      account,
      signal,
    );
    return data;
  }
}
