import type { PageIterator } from "../pagination";
import { Resource } from "../resource";
import type {
  CompanyId,
  ConnectionId,
  Invoice,
  PageOpts,
  PaginatedResponse,
  PushOperation,
} from "../types";

export interface InvoiceAttachment {
  id: string;
  name?: string;
  contentType?: string;
  fileSize?: number;
  modifiedDate?: string;
}

export class Invoices extends Resource {
  private basePath(companyId: string) {
    return `/companies/${companyId}/data/invoices`;
  }

  private pushPath(companyId: string, connectionId: string) {
    return `/companies/${companyId}/connections/${connectionId}/push/invoices`;
  }

  /**
   * Lists invoices with pagination.
   * @example
   * ```ts
   * const page = await client.accounting.invoices.list(companyId, {
   *   query: "status=Open&&amountDue>0",
   *   orderBy: "-issueDate",
   * });
   * ```
   */
  async list(
    companyId: CompanyId | string,
    opts: PageOpts = {},
  ): Promise<PaginatedResponse<Invoice>> {
    return this.listPage<Invoice>(this.basePath(companyId), opts);
  }

  /** Streams all invoices — ideal for large datasets. */
  iterate(companyId: CompanyId | string, opts: PageOpts = {}): PageIterator<Invoice> {
    return super.httpIterate<Invoice>(this.basePath(companyId), opts);
  }

  /** Fetches a single invoice by ID. */
  async get(
    companyId: CompanyId | string,
    invoiceId: string,
    signal?: AbortSignal,
  ): Promise<Invoice> {
    const { data } = await super.httpGet<Invoice>(
      `${this.basePath(companyId)}/${invoiceId}`,
      undefined,
      signal,
    );
    return data;
  }

  /**
   * Creates an invoice (async — returns a PushOperation).
   * Poll `client.platform.pushOperations.pollUntilDone()` for completion.
   */
  async create(
    companyId: CompanyId | string,
    connectionId: ConnectionId | string,
    invoice: Partial<Invoice>,
    signal?: AbortSignal,
  ): Promise<PushOperation> {
    const { data } = await super.post<PushOperation>(
      this.pushPath(companyId, connectionId),
      invoice,
      signal,
    );
    return data;
  }

  /**
   * Updates an existing invoice (async — returns a PushOperation).
   */
  async update(
    companyId: CompanyId | string,
    connectionId: ConnectionId | string,
    invoiceId: string,
    invoice: Partial<Invoice>,
    signal?: AbortSignal,
  ): Promise<PushOperation> {
    const { data } = await super.put<PushOperation>(
      `${this.pushPath(companyId, connectionId)}/${invoiceId}`,
      invoice,
      signal,
    );
    return data;
  }

  /**
   * Deletes an invoice (async — returns a PushOperation).
   */
  async deleteInvoice(
    companyId: CompanyId | string,
    connectionId: ConnectionId | string,
    invoiceId: string,
    signal?: AbortSignal,
  ): Promise<PushOperation> {
    const { data } = await super.httpDelete<PushOperation>(
      `${this.pushPath(companyId, connectionId)}/${invoiceId}`,
      signal,
    );
    return data;
  }

  /** Returns the push model for creating invoices. */
  async getCreateModel(
    companyId: CompanyId | string,
    connectionId: ConnectionId | string,
    signal?: AbortSignal,
  ): Promise<Record<string, unknown>> {
    const { data } = await super.httpGet<Record<string, unknown>>(
      `${this.pushPath(companyId, connectionId)}/model`,
      undefined,
      signal,
    );
    return data;
  }

  /** Lists attachments for an invoice. */
  async listAttachments(
    companyId: CompanyId | string,
    invoiceId: string,
    signal?: AbortSignal,
  ): Promise<InvoiceAttachment[]> {
    const { data } = await super.httpGet<{ attachments?: InvoiceAttachment[] }>(
      `${this.basePath(companyId)}/${invoiceId}/attachments`,
      undefined,
      signal,
    );
    return data.attachments ?? [];
  }

  /** Uploads an attachment to an invoice. */
  async uploadAttachment(
    companyId: CompanyId | string,
    connectionId: ConnectionId | string,
    invoiceId: string,
    file: Blob | ArrayBuffer,
    contentType: string,
    signal?: AbortSignal,
  ): Promise<void> {
    await super.postBinary(
      `/companies/${companyId}/connections/${connectionId}/push/invoices/${invoiceId}/attachments`,
      file,
      contentType,
      signal,
    );
  }

  /** Downloads an attachment as raw bytes. */
  async downloadAttachment(
    companyId: CompanyId | string,
    invoiceId: string,
    attachmentId: string,
    signal?: AbortSignal,
  ): Promise<ArrayBuffer> {
    const { data } = await super.getBinary(
      `${this.basePath(companyId)}/${invoiceId}/attachments/${attachmentId}/download`,
      signal,
    );
    return data;
  }
}
