import type { PageIterator } from "../pagination";
import { Resource } from "../resource";
import type { CompanyId, Connection, ConnectionId, PageOpts, PaginatedResponse } from "../types";

export interface CreateConnectionInput {
  platformKey: string;
}

export interface UpdateConnectionStatusInput {
  status: "Linked" | "Unlinked";
}

export class Connections extends Resource {
  /**
   * Lists all data connections for a company.
   */
  async list(
    companyId: CompanyId | string,
    opts: PageOpts = {},
  ): Promise<PaginatedResponse<Connection>> {
    return this.listPage<Connection>(`/companies/${companyId}/connections`, opts);
  }

  /**
   * Streams all connections for a company.
   */
  iterate(companyId: CompanyId | string, opts: PageOpts = {}): PageIterator<Connection> {
    return super.httpIterate<Connection>(`/companies/${companyId}/connections`, opts);
  }

  /**
   * Returns a single data connection.
   */
  async get(
    companyId: CompanyId | string,
    connectionId: ConnectionId | string,
    signal?: AbortSignal,
  ): Promise<Connection> {
    const { data } = await super.httpGet<Connection>(
      `/companies/${companyId}/connections/${connectionId}`,
      undefined,
      signal,
    );
    return data;
  }

  /**
   * Creates a new data connection (returns a link URL for OAuth).
   */
  async create(
    companyId: CompanyId | string,
    input: CreateConnectionInput,
    signal?: AbortSignal,
  ): Promise<Connection> {
    const { data } = await super.post<Connection>(
      `/companies/${companyId}/connections`,
      input,
      signal,
    );
    return data;
  }

  /**
   * Unlinks a data connection (revokes access without deleting the connection).
   */
  async unlink(
    companyId: CompanyId | string,
    connectionId: ConnectionId | string,
    signal?: AbortSignal,
  ): Promise<Connection> {
    const { data } = await super.patch<Connection>(
      `/companies/${companyId}/connections/${connectionId}`,
      { status: "Unlinked" } satisfies UpdateConnectionStatusInput,
      signal,
    );
    return data;
  }

  /**
   * Deletes a data connection permanently.
   */
  async delete(
    companyId: CompanyId | string,
    connectionId: ConnectionId | string,
    signal?: AbortSignal,
  ): Promise<void> {
    await super.httpDelete(`/companies/${companyId}/connections/${connectionId}`, signal);
  }

  /**
   * Returns the re-authentication URL for a deauthorized connection.
   */
  async getAuthorizationUrl(
    companyId: CompanyId | string,
    connectionId: ConnectionId | string,
    signal?: AbortSignal,
  ): Promise<{ url: string }> {
    const { data } = await super.httpGet<{ url: string }>(
      `/companies/${companyId}/connections/${connectionId}/authorization`,
      undefined,
      signal,
    );
    return data;
  }

  /**
   * Refreshes the connection (triggers a new data sync).
   */
  async refresh(
    companyId: CompanyId | string,
    connectionId: ConnectionId | string,
    signal?: AbortSignal,
  ): Promise<void> {
    await super.post(
      `/companies/${companyId}/connections/${connectionId}/push/bankAccounts`,
      undefined,
      signal,
    );
  }
}
