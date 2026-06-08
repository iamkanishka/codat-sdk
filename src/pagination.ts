import type { PageOpts, PaginatedResponse } from "./types";

export type { PaginatedResponse, PageOpts };
export const DEFAULT_PAGE_SIZE = 100;
export const MAX_PAGE_SIZE = 5_000;

export interface PageParams {
  pageNumber: number;
  pageSize: number;
  query?: string;
  orderBy?: string;
}
export type PageFetcher<T> = (page: number) => Promise<PaginatedResponse<T>>;

export function buildPageParams(opts: PageOpts = {}): PageParams {
  return {
    pageNumber: opts.page ?? 1,
    pageSize: Math.min(opts.pageSize ?? DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE),
    ...(opts.query != null && { query: opts.query }),
    ...(opts.orderBy != null && { orderBy: opts.orderBy }),
  };
}

export function normalisePageResponse<T>(body: {
  results?: T[];
  pageNumber?: number;
  pageSize?: number;
  totalResults?: number;
}): PaginatedResponse<T> {
  const results = body.results ?? [];
  const pageNumber = body.pageNumber ?? 1;
  const pageSize = body.pageSize ?? DEFAULT_PAGE_SIZE;
  const totalResults = body.totalResults ?? 0;
  const totalPages = pageSize > 0 ? Math.ceil(totalResults / pageSize) : 0;
  return {
    results,
    pageNumber,
    pageSize,
    totalResults,
    totalPages,
    hasMore: pageNumber * pageSize < totalResults,
  };
}

export async function* paginate<T>(fetchPage: PageFetcher<T>): AsyncGenerator<T, void, undefined> {
  let page = 1,
    hasMore = true;
  while (hasMore) {
    const r = await fetchPage(page);
    for (const item of r.results) yield item;
    hasMore = r.hasMore;
    page++;
  }
}

export async function fetchAll<T>(fetchPage: PageFetcher<T>): Promise<T[]> {
  const first = await fetchPage(1);
  const results = [...first.results];
  if (!first.hasMore) return results;
  const rest = await Promise.all(
    Array.from({ length: first.totalPages - 1 }, (_, i) => fetchPage(i + 2)),
  );
  for (const p of rest) results.push(...p.results);
  return results;
}

export class PageIterator<T> implements AsyncIterable<T> {
  constructor(private readonly fetchPage: PageFetcher<T>) {}
  [Symbol.asyncIterator](): AsyncGenerator<T, void, undefined> {
    return paginate(this.fetchPage);
  }
  async toArray(): Promise<T[]> {
    return fetchAll(this.fetchPage);
  }
  async take(n: number): Promise<T[]> {
    const r: T[] = [];
    for await (const item of this) {
      r.push(item);
      if (r.length >= n) break;
    }
    return r;
  }
  async *map<U>(fn: (item: T) => U | Promise<U>): AsyncGenerator<U, void, undefined> {
    for await (const item of this) yield await fn(item);
  }
  async *filter(fn: (item: T) => boolean | Promise<boolean>): AsyncGenerator<T, void, undefined> {
    for await (const item of this) if (await fn(item)) yield item;
  }
}
