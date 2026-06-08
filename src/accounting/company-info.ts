import { Resource } from "../resource";
import type { CompanyId, CompanyInfo } from "../types";

export class CompanyInfoResource extends Resource {
  async get(companyId: CompanyId | string, signal?: AbortSignal): Promise<CompanyInfo> {
    const { data } = await super.httpGet<CompanyInfo>(
      `/companies/${companyId}/data/info`,
      undefined,
      signal,
    );
    return data;
  }
}
