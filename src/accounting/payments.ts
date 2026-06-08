import type { PageIterator } from "../pagination";
import { Resource } from "../resource";
import type {
  CompanyId,
  ConnectionId,
  PageOpts,
  PaginatedResponse,
  Payment,
  PushOperation,
} from "../types";

export class Payments extends Resource {
  async list(
    companyId: CompanyId | string,
    opts: PageOpts = {},
  ): Promise<PaginatedResponse<Payment>> {
    return this.listPage<Payment>(`/companies/${companyId}/data/payments`, opts);
  }
  iterate(companyId: CompanyId | string, opts: PageOpts = {}): PageIterator<Payment> {
    return super.httpIterate<Payment>(`/companies/${companyId}/data/payments`, opts);
  }
  async get(
    companyId: CompanyId | string,
    paymentId: string,
    signal?: AbortSignal,
  ): Promise<Payment> {
    const { data } = await super.httpGet<Payment>(
      `/companies/${companyId}/data/payments/${paymentId}`,
      undefined,
      signal,
    );
    return data;
  }
  async create(
    companyId: CompanyId | string,
    connectionId: ConnectionId | string,
    payment: Partial<Payment>,
    signal?: AbortSignal,
  ): Promise<PushOperation> {
    const { data } = await super.post<PushOperation>(
      `/companies/${companyId}/connections/${connectionId}/push/payments`,
      payment,
      signal,
    );
    return data;
  }
}
