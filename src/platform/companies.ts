import type { PageIterator } from "../pagination";
import { Resource } from "../resource";
import type { PageOpts, PaginatedResponse, Company, CompanyId, CompanyTags } from "../types";

export interface CreateCompanyInput {
  name: string;
  description?: string;
  groups?: Array<{ id: string }>;
  tags?: CompanyTags;
}

export interface UpdateCompanyInput {
  name?: string;
  description?: string;
  tags?: CompanyTags;
}

export class Companies extends Resource {
  /**
   * Returns a paginated list of companies.
   *
   * @example
   * ```ts
   * const { results, totalResults } = await client.platform.companies.list({ pageSize: 50 });
   * ```
   */
  async list(opts: PageOpts = {}): Promise<PaginatedResponse<Company>> {
    return this.listPage<Company>("/companies", opts);
  }

  /**
   * Returns a `PageIterator` for lazy streaming of all companies.
   *
   * @example
   * ```ts
   * for await (const company of client.platform.companies.iterate()) {
   *   console.log(company.name);
   * }
   * ```
   */
  iterate(opts: PageOpts = {}): PageIterator<Company> {
    return super.httpIterate<Company>("/companies", opts);
  }

  /**
   * Fetches a single company by ID.
   */
  async get(companyId: CompanyId | string, signal?: AbortSignal): Promise<Company> {
    const { data } = await super.httpGet<Company>(`/companies/${companyId}`, undefined, signal);
    return data;
  }

  /**
   * Creates a new Codat company.
   */
  async create(input: CreateCompanyInput, signal?: AbortSignal): Promise<Company> {
    const { data } = await super.post<Company>("/companies", input, signal);
    return data;
  }

  /**
   * Updates an existing company.
   */
  async update(
    companyId: CompanyId | string,
    input: UpdateCompanyInput,
    signal?: AbortSignal,
  ): Promise<Company> {
    const { data } = await super.put<Company>(`/companies/${companyId}`, input, signal);
    return data;
  }

  /**
   * Archives (soft-deletes) a company.
   */
  async delete(companyId: CompanyId | string, signal?: AbortSignal): Promise<void> {
    await super.httpDelete(`/companies/${companyId}`, signal);
  }

  /**
   * Generates an access token for the Codat Link UI.
   */
  async getAccessToken(
    companyId: CompanyId | string,
    signal?: AbortSignal,
  ): Promise<{ accessToken: string }> {
    const { data } = await super.post<{ accessToken: string }>(
      `/companies/${companyId}/accessToken`,
      undefined,
      signal,
    );
    return data;
  }

  /**
   * Updates company tags (replaces all existing tags).
   */
  async updateTags(
    companyId: CompanyId | string,
    tags: CompanyTags,
    signal?: AbortSignal,
  ): Promise<Company> {
    const { data } = await super.patch<Company>(`/companies/${companyId}`, { tags }, signal);
    return data;
  }
}
