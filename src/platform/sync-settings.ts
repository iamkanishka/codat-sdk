import { Resource } from "../resource";
import type { CompanyId, SyncSettings } from "../types";

export class SyncSettingsResource extends Resource {
  async get(companyId: CompanyId | string, signal?: AbortSignal): Promise<SyncSettings> {
    const { data } = await super.httpGet<SyncSettings>(
      `/companies/${companyId}/syncSettings`,
      undefined,
      signal,
    );
    return data;
  }
  async update(
    companyId: CompanyId | string,
    settings: SyncSettings,
    signal?: AbortSignal,
  ): Promise<void> {
    await super.post(`/companies/${companyId}/syncSettings`, settings, signal);
  }
}
