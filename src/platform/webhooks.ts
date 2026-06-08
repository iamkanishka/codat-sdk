import { Resource } from "../resource";
import type { CompanyId, PageOpts, PaginatedResponse, WebhookConsumer, WebhookId } from "../types";

export interface CreateWebhookInput {
  name?: string;
  url: string;
  eventTypes?: string[];
  companyId?: CompanyId | string;
}

export class Webhooks extends Resource {
  async list(opts: PageOpts = {}): Promise<PaginatedResponse<WebhookConsumer>> {
    return this.listPage<WebhookConsumer>("/webhooks", opts);
  }
  async get(webhookId: WebhookId | string, signal?: AbortSignal): Promise<WebhookConsumer> {
    const { data } = await super.httpGet<WebhookConsumer>(
      `/webhooks/${webhookId}`,
      undefined,
      signal,
    );
    return data;
  }
  async create(input: CreateWebhookInput, signal?: AbortSignal): Promise<WebhookConsumer> {
    const { data } = await super.post<WebhookConsumer>("/webhooks", input, signal);
    return data;
  }
  async delete(webhookId: WebhookId | string, signal?: AbortSignal): Promise<void> {
    await super.httpDelete(`/webhooks/${webhookId}`, signal);
  }
}
