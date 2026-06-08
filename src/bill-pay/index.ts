import type { PageIterator } from "../pagination";
import { Resource } from "../resource";
import type {
  Bill,
  CompanyId,
  ConnectionId,
  PageOpts,
  PaginatedResponse,
  PushOperation,
  Supplier,
} from "../types";

export interface BillPayment {
  id?: string;
  supplierRef: { id: string };
  accountRef: { id: string };
  currency: string;
  date: string;
  lines: Array<{ amount: number; links: Array<{ type: string; id?: string; amount?: number }> }>;
  totalAmount: number;
  modifiedDate?: string;
}

export class BillPayBills extends Resource {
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
}

export class BillPaySuppliers extends Resource {
  async list(
    companyId: CompanyId | string,
    opts: PageOpts = {},
  ): Promise<PaginatedResponse<Supplier>> {
    return this.listPage<Supplier>(`/companies/${companyId}/data/suppliers`, opts);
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
}

export class BillPayPayments extends Resource {
  async create(
    companyId: CompanyId | string,
    connectionId: ConnectionId | string,
    payment: Partial<BillPayment>,
    signal?: AbortSignal,
  ): Promise<PushOperation> {
    const { data } = await super.post<PushOperation>(
      `/companies/${companyId}/connections/${connectionId}/push/billPayments`,
      payment,
      signal,
    );
    return data;
  }
  async list(
    companyId: CompanyId | string,
    opts: PageOpts = {},
  ): Promise<PaginatedResponse<BillPayment>> {
    return this.listPage<BillPayment>(`/companies/${companyId}/data/billPayments`, opts);
  }
}
