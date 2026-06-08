import type { CodatConfig } from "./config";
import { type HttpResponse, type RequestOptions, request } from "./http";
import {
  PageIterator,
  type PageOpts,
  type PaginatedResponse,
  buildPageParams,
  normalisePageResponse,
} from "./pagination";

/**
 * Base class for all Codat API resource modules.
 *
 * Protected HTTP helpers are prefixed with `http` so subclasses can freely
 * define their own public `get`, `iterate`, and `delete` methods without
 * conflicting with the base class signatures (TS2416 / TS4114).
 */
export abstract class Resource {
  constructor(protected readonly config: CodatConfig) {}

  // ---------------------------------------------------------------------------
  // HTTP verbs — named `http*` to avoid signature conflicts with subclass APIs
  // ---------------------------------------------------------------------------

  protected httpGet<T>(
    path: string,
    params?: RequestOptions["params"],
    signal?: AbortSignal,
  ): Promise<HttpResponse<T>> {
    const opts: RequestOptions = { method: "GET", path };
    if (params !== undefined) opts.params = params;
    if (signal !== undefined) opts.signal = signal;
    return request<T>(this.config, opts, this.config.hooks);
  }

  protected httpPost<T>(
    path: string,
    body?: unknown,
    signal?: AbortSignal,
  ): Promise<HttpResponse<T>> {
    const opts: RequestOptions = { method: "POST", path };
    if (body !== undefined) opts.body = body;
    if (signal !== undefined) opts.signal = signal;
    return request<T>(this.config, opts, this.config.hooks);
  }

  protected httpPut<T>(
    path: string,
    body?: unknown,
    signal?: AbortSignal,
  ): Promise<HttpResponse<T>> {
    const opts: RequestOptions = { method: "PUT", path };
    if (body !== undefined) opts.body = body;
    if (signal !== undefined) opts.signal = signal;
    return request<T>(this.config, opts, this.config.hooks);
  }

  protected httpPatch<T>(
    path: string,
    body?: unknown,
    signal?: AbortSignal,
  ): Promise<HttpResponse<T>> {
    const opts: RequestOptions = { method: "PATCH", path };
    if (body !== undefined) opts.body = body;
    if (signal !== undefined) opts.signal = signal;
    return request<T>(this.config, opts, this.config.hooks);
  }

  protected httpDelete<T = null>(path: string, signal?: AbortSignal): Promise<HttpResponse<T>> {
    const opts: RequestOptions = { method: "DELETE", path };
    if (signal !== undefined) opts.signal = signal;
    return request<T>(this.config, opts, this.config.hooks);
  }

  protected httpPostBinary<T>(
    path: string,
    body: Blob | ArrayBuffer | Uint8Array,
    contentType: string,
    signal?: AbortSignal,
  ): Promise<HttpResponse<T>> {
    const opts: RequestOptions = { method: "POST", path, binaryBody: body, contentType };
    if (signal !== undefined) opts.signal = signal;
    return request<T>(this.config, opts, this.config.hooks);
  }

  protected httpGetBinary(path: string, signal?: AbortSignal): Promise<HttpResponse<ArrayBuffer>> {
    const opts: RequestOptions = { method: "GET", path, accept: "application/octet-stream" };
    if (signal !== undefined) opts.signal = signal;
    return request<ArrayBuffer>(this.config, opts, this.config.hooks);
  }

  // ---------------------------------------------------------------------------
  // Backward-compatible aliases — subclasses that call super.post / super.put
  // / super.patch / super.postBinary / super.getBinary continue to work.
  // `super.get` and `super.delete` are NOT aliased because every subclass
  // overrides those with incompatible signatures and never calls super for them.
  // ---------------------------------------------------------------------------

  /** @deprecated Use httpPost() */
  protected post<T>(path: string, body?: unknown, signal?: AbortSignal): Promise<HttpResponse<T>> {
    return this.httpPost<T>(path, body, signal);
  }

  /** @deprecated Use httpPut() */
  protected put<T>(path: string, body?: unknown, signal?: AbortSignal): Promise<HttpResponse<T>> {
    return this.httpPut<T>(path, body, signal);
  }

  /** @deprecated Use httpPatch() */
  protected patch<T>(path: string, body?: unknown, signal?: AbortSignal): Promise<HttpResponse<T>> {
    return this.httpPatch<T>(path, body, signal);
  }

  /** @deprecated Use httpPostBinary() */
  protected postBinary<T>(
    path: string,
    body: Blob | ArrayBuffer | Uint8Array,
    contentType: string,
    signal?: AbortSignal,
  ): Promise<HttpResponse<T>> {
    return this.httpPostBinary<T>(path, body, contentType, signal);
  }

  /** @deprecated Use httpGetBinary() */
  protected getBinary(path: string, signal?: AbortSignal): Promise<HttpResponse<ArrayBuffer>> {
    return this.httpGetBinary(path, signal);
  }

  // ---------------------------------------------------------------------------
  // Pagination helpers
  // ---------------------------------------------------------------------------

  protected async listPage<T>(
    path: string,
    opts: PageOpts = {},
    extraParams?: Record<string, string | number | undefined>,
  ): Promise<PaginatedResponse<T>> {
    const { pageNumber, pageSize, query, orderBy } = buildPageParams(opts);

    const params: Record<string, string | number | boolean | undefined> = {
      pageNumber,
      pageSize,
      ...(query !== undefined && { query }),
      ...(orderBy !== undefined && { orderBy }),
      ...extraParams,
    };

    const httpResponse = await request<{
      results?: T[];
      pageNumber?: number;
      pageSize?: number;
      totalResults?: number;
    }>(this.config, { method: "GET", path, params }, this.config.hooks);

    return normalisePageResponse<T>(httpResponse.data);
  }

  protected httpIterate<T>(
    path: string,
    opts: PageOpts = {},
    extraParams?: Record<string, string | number | undefined>,
  ): PageIterator<T> {
    return new PageIterator<T>((page) => this.listPage<T>(path, { ...opts, page }, extraParams));
  }
}
