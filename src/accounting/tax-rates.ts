import type { PageIterator } from "../pagination";
import { Resource } from "../resource";
import type { CompanyId, PageOpts, PaginatedResponse, TaxRate } from "../types";

export class TaxRates extends Resource {
  async list(
    companyId: CompanyId | string,
    opts: PageOpts = {},
  ): Promise<PaginatedResponse<TaxRate>> {
    return this.listPage<TaxRate>(`/companies/${companyId}/data/taxRates`, opts);
  }
  iterate(companyId: CompanyId | string, opts: PageOpts = {}): PageIterator<TaxRate> {
    return super.httpIterate<TaxRate>(`/companies/${companyId}/data/taxRates`, opts);
  }
  async get(
    companyId: CompanyId | string,
    taxRateId: string,
    signal?: AbortSignal,
  ): Promise<TaxRate> {
    const { data } = await super.httpGet<TaxRate>(
      `/companies/${companyId}/data/taxRates/${taxRateId}`,
      undefined,
      signal,
    );
    return data;
  }
}
