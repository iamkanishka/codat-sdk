import { describe, expect, it, vi } from "vitest";
import {
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_SIZE,
  PageIterator,
  buildPageParams,
  fetchAll,
  normalisePageResponse,
  paginate,
} from "../src/pagination";
import type { PaginatedResponse } from "../src/pagination";

function makePage<T>(
  results: T[],
  opts: { page?: number; total?: number; pageSize?: number } = {},
): PaginatedResponse<T> {
  const pageNumber = opts.page ?? 1;
  const pageSize = opts.pageSize ?? 100;
  const totalResults = opts.total ?? results.length;
  const totalPages = Math.ceil(totalResults / pageSize);
  const hasMore = pageNumber * pageSize < totalResults;
  return { results, pageNumber, pageSize, totalResults, totalPages, hasMore };
}

describe("buildPageParams()", () => {
  it("uses defaults when called with no args", () => {
    const p = buildPageParams();
    expect(p.pageNumber).toBe(1);
    expect(p.pageSize).toBe(DEFAULT_PAGE_SIZE);
    expect(p.query).toBeUndefined();
    expect(p.orderBy).toBeUndefined();
  });

  it("respects provided page and pageSize", () => {
    const p = buildPageParams({ page: 3, pageSize: 50 });
    expect(p.pageNumber).toBe(3);
    expect(p.pageSize).toBe(50);
  });

  it("caps pageSize at MAX_PAGE_SIZE", () => {
    const p = buildPageParams({ pageSize: 99_999 });
    expect(p.pageSize).toBe(MAX_PAGE_SIZE);
  });

  it("includes query and orderBy when provided", () => {
    const p = buildPageParams({ query: "status=Open", orderBy: "-issueDate" });
    expect(p.query).toBe("status=Open");
    expect(p.orderBy).toBe("-issueDate");
  });
});

describe("normalisePageResponse()", () => {
  it("builds correct struct from raw API body", () => {
    const page = normalisePageResponse({
      results: [{ id: "1" }, { id: "2" }],
      pageNumber: 1,
      pageSize: 100,
      totalResults: 250,
    });
    expect(page.results).toHaveLength(2);
    expect(page.pageNumber).toBe(1);
    expect(page.pageSize).toBe(100);
    expect(page.totalResults).toBe(250);
    expect(page.totalPages).toBe(3);
    expect(page.hasMore).toBe(true);
  });

  it("sets hasMore false on the last page", () => {
    const page = normalisePageResponse({
      results: [{ id: "x" }],
      pageNumber: 3,
      pageSize: 100,
      totalResults: 250,
    });
    expect(page.hasMore).toBe(false);
  });

  it("handles missing fields gracefully", () => {
    const page = normalisePageResponse({ results: [] });
    expect(page.totalResults).toBe(0);
    expect(page.hasMore).toBe(false);
    expect(page.totalPages).toBe(0);
  });
});

describe("paginate()", () => {
  it("yields all items across multiple pages", async () => {
    const pages: Record<number, PaginatedResponse<{ id: string }>> = {
      1: makePage([{ id: "a" }, { id: "b" }], { page: 1, total: 5, pageSize: 2 }),
      2: makePage([{ id: "c" }, { id: "d" }], { page: 2, total: 5, pageSize: 2 }),
      3: makePage([{ id: "e" }], { page: 3, total: 5, pageSize: 2 }),
    };

    const results: { id: string }[] = [];
    for await (const item of paginate((p) =>
      Promise.resolve(
        pages[p] ??
          (() => {
            throw new Error(`No page ${p}`);
          })(),
      ),
    )) {
      results.push(item);
    }

    expect(results.map((r) => r.id)).toEqual(["a", "b", "c", "d", "e"]);
  });

  it("yields nothing for an empty first page", async () => {
    const items: unknown[] = [];
    for await (const item of paginate(() => Promise.resolve(makePage([])))) {
      items.push(item);
    }
    expect(items).toHaveLength(0);
  });

  it("stops when hasMore is false", async () => {
    const fetchPage = vi.fn().mockResolvedValue(makePage([{ id: "1" }], { total: 1 }));
    const items: unknown[] = [];
    for await (const item of paginate(fetchPage)) {
      items.push(item);
    }
    expect(fetchPage).toHaveBeenCalledTimes(1);
    expect(items).toHaveLength(1);
  });
});

describe("fetchAll()", () => {
  it("returns flat array of all items from multiple pages", async () => {
    const pages: Record<number, PaginatedResponse<{ id: string }>> = {
      1: makePage([{ id: "1" }, { id: "2" }], { page: 1, total: 4, pageSize: 2 }),
      2: makePage([{ id: "3" }, { id: "4" }], { page: 2, total: 4, pageSize: 2 }),
    };

    const results = await fetchAll((p) =>
      Promise.resolve(
        pages[p] ??
          (() => {
            throw new Error(`No page ${p}`);
          })(),
      ),
    );
    expect(results.map((r) => r.id)).toEqual(["1", "2", "3", "4"]);
  });

  it("returns first page results if no more pages", async () => {
    const results = await fetchAll(() => Promise.resolve(makePage([{ id: "solo" }])));
    expect(results).toHaveLength(1);
    expect(results[0]?.id).toBe("solo");
  });
});

describe("PageIterator", () => {
  const makeIterator = (items: { id: string }[], total: number, pageSize = 2) => {
    const _pages = Math.ceil(total / pageSize);
    void _pages;
    return new PageIterator<{ id: string }>((page) => {
      const start = (page - 1) * pageSize;
      const slice = items.slice(start, start + pageSize);
      return Promise.resolve(makePage(slice, { page, total, pageSize }));
    });
  };

  it("supports for-await-of", async () => {
    const iter = makeIterator([{ id: "a" }, { id: "b" }, { id: "c" }], 3);
    const ids: string[] = [];
    for await (const item of iter) {
      ids.push(item.id);
    }
    expect(ids).toEqual(["a", "b", "c"]);
  });

  it("toArray() collects all items", async () => {
    const iter = makeIterator([{ id: "1" }, { id: "2" }, { id: "3" }], 3);
    const all = await iter.toArray();
    expect(all.map((i) => i.id)).toEqual(["1", "2", "3"]);
  });

  it("take() limits results", async () => {
    const iter = makeIterator([{ id: "1" }, { id: "2" }, { id: "3" }, { id: "4" }], 4);
    const first2 = await iter.take(2);
    expect(first2).toHaveLength(2);
    expect(first2[0]?.id).toBe("1");
  });

  it("map() transforms items lazily", async () => {
    const iter = makeIterator([{ id: "a" }, { id: "b" }], 2, 10);
    const upper: string[] = [];
    for await (const s of iter.map((i) => i.id.toUpperCase())) {
      upper.push(s);
    }
    expect(upper).toEqual(["A", "B"]);
  });

  it("filter() excludes non-matching items", async () => {
    const iter = makeIterator([{ id: "keep" }, { id: "skip" }, { id: "keep2" }], 3, 10);
    const kept: { id: string }[] = [];
    for await (const item of iter.filter((i) => i.id.startsWith("keep"))) {
      kept.push(item);
    }
    expect(kept.map((i) => i.id)).toEqual(["keep", "keep2"]);
  });
});
