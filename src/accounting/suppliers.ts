import type { PageIterator } from "../pagination";
import { Resource } from "../resource";
import type {
  CompanyId,
  ConnectionId,
  PageOpts,
  PaginatedResponse,
  PushOperation,
  Supplier,
} from "../types";

export class Suppliers extends Resource {
  async list(
    companyId: CompanyId | string,
    opts: PageOpts = {},
  ): Promise<PaginatedResponse<Supplier>> {
    return this.listPage<Supplier>(`/companies/${companyId}/data/suppliers`, opts);
  }
  iterate(companyId: CompanyId | string, opts: PageOpts = {}): PageIterator<Supplier> {
    return super.httpIterate<Supplier>(`/companies/${companyId}/data/suppliers`, opts);
  }
  async get(
    companyId: CompanyId | string,
    supplierId: string,
    signal?: AbortSignal,
  ): Promise<Supplier> {
    const { data } = await super.httpGet<Supplier>(
      `/companies/${companyId}/data/suppliers/${supplierId}`,
      undefined,
      signal,
    );
    return data;
  }
  async create(
    companyId: CompanyId | string,
    connectionId: ConnectionId | string,
    supplier: Partial<Supplier>,
    signal?: AbortSignal,
  ): Promise<PushOperation> {
    const { data } = await super.post<PushOperation>(
      `/companies/${companyId}/connections/${connectionId}/push/suppliers`,
      supplier,
      signal,
    );
    return data;
  }
  async update(
    companyId: CompanyId | string,
    connectionId: ConnectionId | string,
    supplierId: string,
    supplier: Partial<Supplier>,
    signal?: AbortSignal,
  ): Promise<PushOperation> {
    const { data } = await super.put<PushOperation>(
      `/companies/${companyId}/connections/${connectionId}/push/suppliers/${supplierId}`,
      supplier,
      signal,
    );
    return data;
  }
}
