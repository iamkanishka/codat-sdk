import type { PageIterator } from "../pagination";
import { Resource } from "../resource";
import type {
  CompanyId,
  ConnectionId,
  JournalEntry,
  PageOpts,
  PaginatedResponse,
  PushOperation,
} from "../types";

export class JournalEntries extends Resource {
  async list(
    companyId: CompanyId | string,
    opts: PageOpts = {},
  ): Promise<PaginatedResponse<JournalEntry>> {
    return this.listPage<JournalEntry>(`/companies/${companyId}/data/journalEntries`, opts);
  }
  iterate(companyId: CompanyId | string, opts: PageOpts = {}): PageIterator<JournalEntry> {
    return super.httpIterate<JournalEntry>(`/companies/${companyId}/data/journalEntries`, opts);
  }
  async get(
    companyId: CompanyId | string,
    journalEntryId: string,
    signal?: AbortSignal,
  ): Promise<JournalEntry> {
    const { data } = await super.httpGet<JournalEntry>(
      `/companies/${companyId}/data/journalEntries/${journalEntryId}`,
      undefined,
      signal,
    );
    return data;
  }
  async create(
    companyId: CompanyId | string,
    connectionId: ConnectionId | string,
    entry: Partial<JournalEntry>,
    signal?: AbortSignal,
  ): Promise<PushOperation> {
    const { data } = await super.post<PushOperation>(
      `/companies/${companyId}/connections/${connectionId}/push/journalEntries`,
      entry,
      signal,
    );
    return data;
  }
  async deleteEntry(
    companyId: CompanyId | string,
    connectionId: ConnectionId | string,
    journalEntryId: string,
    signal?: AbortSignal,
  ): Promise<PushOperation> {
    const { data } = await super.httpDelete<PushOperation>(
      `/companies/${companyId}/connections/${connectionId}/push/journalEntries/${journalEntryId}`,
      signal,
    );
    return data;
  }
}
