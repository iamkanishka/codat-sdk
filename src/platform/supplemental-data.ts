import { Resource } from "../resource";
import type { CompanyId, ConnectionId, SupplementalDataConfig } from "../types";

export class SupplementalData extends Resource {
  async get(
    companyId: CompanyId | string,
    connectionId: ConnectionId | string,
    dataType: string,
    signal?: AbortSignal,
  ): Promise<SupplementalDataConfig> {
    const { data } = await super.httpGet<SupplementalDataConfig>(
      `/companies/${companyId}/connections/${connectionId}/data/supplementalData/configure/${dataType}`,
      undefined,
      signal,
    );
    return data;
  }
  async configure(
    companyId: CompanyId | string,
    connectionId: ConnectionId | string,
    dataType: string,
    config: SupplementalDataConfig,
    signal?: AbortSignal,
  ): Promise<void> {
    await super.put(
      `/companies/${companyId}/connections/${connectionId}/data/supplementalData/configure/${dataType}`,
      config,
      signal,
    );
  }
}
