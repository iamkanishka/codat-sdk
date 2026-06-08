import type { PageIterator } from "../pagination";
import { Resource } from "../resource";
import type {
  CompanyId,
  ConnectionId,
  Item,
  PageOpts,
  PaginatedResponse,
  PushOperation,
} from "../types";

export class Items extends Resource {
  async list(companyId: CompanyId | string, opts: PageOpts = {}): Promise<PaginatedResponse<Item>> {
    return this.listPage<Item>(`/companies/${companyId}/data/items`, opts);
  }
  iterate(companyId: CompanyId | string, opts: PageOpts = {}): PageIterator<Item> {
    return super.httpIterate<Item>(`/companies/${companyId}/data/items`, opts);
  }
  async get(companyId: CompanyId | string, itemId: string, signal?: AbortSignal): Promise<Item> {
    const { data } = await super.httpGet<Item>(
      `/companies/${companyId}/data/items/${itemId}`,
      undefined,
      signal,
    );
    return data;
  }
  async create(
    companyId: CompanyId | string,
    connectionId: ConnectionId | string,
    item: Partial<Item>,
    signal?: AbortSignal,
  ): Promise<PushOperation> {
    const { data } = await super.post<PushOperation>(
      `/companies/${companyId}/connections/${connectionId}/push/items`,
      item,
      signal,
    );
    return data;
  }
}
