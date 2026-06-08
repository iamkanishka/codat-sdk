import type { PageIterator } from "../pagination";
import { Resource } from "../resource";
import type {
  CompanyId,
  ConnectionId,
  Customer,
  PageOpts,
  PaginatedResponse,
  PushOperation,
} from "../types";

export class Customers extends Resource {
  async list(
    companyId: CompanyId | string,
    opts: PageOpts = {},
  ): Promise<PaginatedResponse<Customer>> {
    return this.listPage<Customer>(`/companies/${companyId}/data/customers`, opts);
  }
  iterate(companyId: CompanyId | string, opts: PageOpts = {}): PageIterator<Customer> {
    return super.httpIterate<Customer>(`/companies/${companyId}/data/customers`, opts);
  }
  async get(
    companyId: CompanyId | string,
    customerId: string,
    signal?: AbortSignal,
  ): Promise<Customer> {
    const { data } = await super.httpGet<Customer>(
      `/companies/${companyId}/data/customers/${customerId}`,
      undefined,
      signal,
    );
    return data;
  }
  async create(
    companyId: CompanyId | string,
    connectionId: ConnectionId | string,
    customer: Partial<Customer>,
    signal?: AbortSignal,
  ): Promise<PushOperation> {
    const { data } = await super.post<PushOperation>(
      `/companies/${companyId}/connections/${connectionId}/push/customers`,
      customer,
      signal,
    );
    return data;
  }
  async update(
    companyId: CompanyId | string,
    connectionId: ConnectionId | string,
    customerId: string,
    customer: Partial<Customer>,
    signal?: AbortSignal,
  ): Promise<PushOperation> {
    const { data } = await super.put<PushOperation>(
      `/companies/${companyId}/connections/${connectionId}/push/customers/${customerId}`,
      customer,
      signal,
    );
    return data;
  }
}
