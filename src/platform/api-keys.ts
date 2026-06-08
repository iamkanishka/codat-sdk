import { Resource } from "../resource";
import type { ApiKey, ApiKeyId, PageOpts, PaginatedResponse } from "../types";

export interface CreateApiKeyInput {
  name: string;
}

export class ApiKeys extends Resource {
  async list(opts: PageOpts = {}): Promise<PaginatedResponse<ApiKey>> {
    return this.listPage<ApiKey>("/apiKeys", opts);
  }
  async create(input: CreateApiKeyInput, signal?: AbortSignal): Promise<ApiKey> {
    const { data } = await super.post<ApiKey>("/apiKeys", input, signal);
    return data;
  }
  async delete(apiKeyId: ApiKeyId | string, signal?: AbortSignal): Promise<void> {
    await super.httpDelete(`/apiKeys/${apiKeyId}`, signal);
  }
}
