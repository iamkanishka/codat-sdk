import { Resource } from "../resource";
import type { CompanyId, ConnectionId, DataTypeStatus } from "../types";

export class DataStatus extends Resource {
  async getAll(
    companyId: CompanyId | string,
    signal?: AbortSignal,
  ): Promise<Record<string, DataTypeStatus>> {
    const { data } = await super.httpGet<Record<string, DataTypeStatus>>(
      `/companies/${companyId}/dataStatus`,
      undefined,
      signal,
    );
    return data;
  }
  async get(
    companyId: CompanyId | string,
    dataType: string,
    signal?: AbortSignal,
  ): Promise<DataTypeStatus> {
    const { data } = await super.httpGet<DataTypeStatus>(
      `/companies/${companyId}/dataStatus/${dataType}`,
      undefined,
      signal,
    );
    return data;
  }
  async queue(
    companyId: CompanyId | string,
    connectionId: ConnectionId | string,
    dataType: string,
    signal?: AbortSignal,
  ): Promise<{ id: string }> {
    const { data } = await super.post<{ id: string }>(
      `/companies/${companyId}/data/queue/${dataType}`,
      undefined,
      signal,
    );
    return data;
  }
  async queueAll(
    companyId: CompanyId | string,
    connectionId: ConnectionId | string,
    signal?: AbortSignal,
  ): Promise<void> {
    await super.post(`/companies/${companyId}/data/all`, undefined, signal);
  }
}
