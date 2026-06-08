import type { PageIterator } from "../pagination";
import { Resource } from "../resource";
import type {
  Bill,
  CompanyId,
  ConnectionId,
  PageOpts,
  PaginatedResponse,
  PushOperation,
} from "../types";

export class Bills extends Resource {
  async list(companyId: CompanyId | string, opts: PageOpts = {}): Promise<PaginatedResponse<Bill>> {
    return this.listPage<Bill>(`/companies/${companyId}/data/bills`, opts);
  }
  iterate(companyId: CompanyId | string, opts: PageOpts = {}): PageIterator<Bill> {
    return super.httpIterate<Bill>(`/companies/${companyId}/data/bills`, opts);
  }
  async get(companyId: CompanyId | string, billId: string, signal?: AbortSignal): Promise<Bill> {
    const { data } = await super.httpGet<Bill>(
      `/companies/${companyId}/data/bills/${billId}`,
      undefined,
      signal,
    );
    return data;
  }
  async create(
    companyId: CompanyId | string,
    connectionId: ConnectionId | string,
    bill: Partial<Bill>,
    signal?: AbortSignal,
  ): Promise<PushOperation> {
    const { data } = await super.post<PushOperation>(
      `/companies/${companyId}/connections/${connectionId}/push/bills`,
      bill,
      signal,
    );
    return data;
  }
  async update(
    companyId: CompanyId | string,
    connectionId: ConnectionId | string,
    billId: string,
    bill: Partial<Bill>,
    signal?: AbortSignal,
  ): Promise<PushOperation> {
    const { data } = await super.put<PushOperation>(
      `/companies/${companyId}/connections/${connectionId}/push/bills/${billId}`,
      bill,
      signal,
    );
    return data;
  }
  async getCreateModel(
    companyId: CompanyId | string,
    connectionId: ConnectionId | string,
    signal?: AbortSignal,
  ): Promise<Record<string, unknown>> {
    const { data } = await super.httpGet<Record<string, unknown>>(
      `/companies/${companyId}/connections/${connectionId}/push/bills/model`,
      undefined,
      signal,
    );
    return data;
  }
}
