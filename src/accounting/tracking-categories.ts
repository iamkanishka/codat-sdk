import type { PageIterator } from "../pagination";
import { Resource } from "../resource";
import type { CompanyId, PageOpts, PaginatedResponse, TrackingCategory } from "../types";

export class TrackingCategories extends Resource {
  async list(
    companyId: CompanyId | string,
    opts: PageOpts = {},
  ): Promise<PaginatedResponse<TrackingCategory>> {
    return this.listPage<TrackingCategory>(`/companies/${companyId}/data/trackingCategories`, opts);
  }
  iterate(companyId: CompanyId | string, opts: PageOpts = {}): PageIterator<TrackingCategory> {
    return super.httpIterate<TrackingCategory>(
      `/companies/${companyId}/data/trackingCategories`,
      opts,
    );
  }
  async get(
    companyId: CompanyId | string,
    trackingCategoryId: string,
    signal?: AbortSignal,
  ): Promise<TrackingCategory> {
    const { data } = await super.httpGet<TrackingCategory>(
      `/companies/${companyId}/data/trackingCategories/${trackingCategoryId}`,
      undefined,
      signal,
    );
    return data;
  }
}
