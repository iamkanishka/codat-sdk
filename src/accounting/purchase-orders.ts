import type { PageIterator } from "../pagination";
import { Resource } from "../resource";
import type {
  CompanyId,
  ConnectionId,
  PageOpts,
  PaginatedResponse,
  PurchaseOrder,
  PushOperation,
} from "../types";

export class PurchaseOrders extends Resource {
  async list(
    companyId: CompanyId | string,
    opts: PageOpts = {},
  ): Promise<PaginatedResponse<PurchaseOrder>> {
    return this.listPage<PurchaseOrder>(`/companies/${companyId}/data/purchaseOrders`, opts);
  }
  iterate(companyId: CompanyId | string, opts: PageOpts = {}): PageIterator<PurchaseOrder> {
    return super.httpIterate<PurchaseOrder>(`/companies/${companyId}/data/purchaseOrders`, opts);
  }
  async get(
    companyId: CompanyId | string,
    purchaseOrderId: string,
    signal?: AbortSignal,
  ): Promise<PurchaseOrder> {
    const { data } = await super.httpGet<PurchaseOrder>(
      `/companies/${companyId}/data/purchaseOrders/${purchaseOrderId}`,
      undefined,
      signal,
    );
    return data;
  }
  async create(
    companyId: CompanyId | string,
    connectionId: ConnectionId | string,
    order: Partial<PurchaseOrder>,
    signal?: AbortSignal,
  ): Promise<PushOperation> {
    const { data } = await super.post<PushOperation>(
      `/companies/${companyId}/connections/${connectionId}/push/purchaseOrders`,
      order,
      signal,
    );
    return data;
  }
  async update(
    companyId: CompanyId | string,
    connectionId: ConnectionId | string,
    purchaseOrderId: string,
    order: Partial<PurchaseOrder>,
    signal?: AbortSignal,
  ): Promise<PushOperation> {
    const { data } = await super.put<PushOperation>(
      `/companies/${companyId}/connections/${connectionId}/push/purchaseOrders/${purchaseOrderId}`,
      order,
      signal,
    );
    return data;
  }
}
