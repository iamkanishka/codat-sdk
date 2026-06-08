import type { PageIterator } from "../pagination";
import { Resource } from "../resource";
import type {
  CompanyId,
  ConnectionId,
  CreditNote,
  PageOpts,
  PaginatedResponse,
  PushOperation,
} from "../types";

export class CreditNotes extends Resource {
  async list(
    companyId: CompanyId | string,
    opts: PageOpts = {},
  ): Promise<PaginatedResponse<CreditNote>> {
    return this.listPage<CreditNote>(`/companies/${companyId}/data/creditNotes`, opts);
  }
  iterate(companyId: CompanyId | string, opts: PageOpts = {}): PageIterator<CreditNote> {
    return super.httpIterate<CreditNote>(`/companies/${companyId}/data/creditNotes`, opts);
  }
  async get(
    companyId: CompanyId | string,
    creditNoteId: string,
    signal?: AbortSignal,
  ): Promise<CreditNote> {
    const { data } = await super.httpGet<CreditNote>(
      `/companies/${companyId}/data/creditNotes/${creditNoteId}`,
      undefined,
      signal,
    );
    return data;
  }
  async create(
    companyId: CompanyId | string,
    connectionId: ConnectionId | string,
    note: Partial<CreditNote>,
    signal?: AbortSignal,
  ): Promise<PushOperation> {
    const { data } = await super.post<PushOperation>(
      `/companies/${companyId}/connections/${connectionId}/push/creditNotes`,
      note,
      signal,
    );
    return data;
  }
  async update(
    companyId: CompanyId | string,
    connectionId: ConnectionId | string,
    creditNoteId: string,
    note: Partial<CreditNote>,
    signal?: AbortSignal,
  ): Promise<PushOperation> {
    const { data } = await super.put<PushOperation>(
      `/companies/${companyId}/connections/${connectionId}/push/creditNotes/${creditNoteId}`,
      note,
      signal,
    );
    return data;
  }
}
