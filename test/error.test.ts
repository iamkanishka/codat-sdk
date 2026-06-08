import { describe, expect, it } from "vitest";
import { CodatError, errorFromException, errorFromResponse } from "../src/error";

describe("CodatError", () => {
  it("constructs with required fields", () => {
    const err = new CodatError({ type: "not_found", message: "Company not found" });
    expect(err.type).toBe("not_found");
    expect(err.message).toBe("Company not found");
    expect(err.name).toBe("CodatError");
    expect(err instanceof Error).toBe(true);
    expect(err instanceof CodatError).toBe(true);
  });

  it("sets optional fields", () => {
    const err = new CodatError({
      type: "rate_limited",
      message: "Too many requests",
      statusCode: 429,
      correlationId: "corr-123",
      retryAfterMs: 60_000,
    });
    expect(err.statusCode).toBe(429);
    expect(err.correlationId).toBe("corr-123");
    expect(err.retryAfterMs).toBe(60_000);
  });

  it("correctly identifies retryable types", () => {
    const retryable: Array<CodatError["type"]> = [
      "rate_limited",
      "server_error",
      "service_unavailable",
      "timeout",
      "network_error",
    ];
    const nonRetryable: Array<CodatError["type"]> = [
      "not_found",
      "unauthorized",
      "bad_request",
      "forbidden",
    ];

    for (const type of retryable) {
      expect(new CodatError({ type, message: "" }).retryable).toBe(true);
    }
    for (const type of nonRetryable) {
      expect(new CodatError({ type, message: "" }).retryable).toBe(false);
    }
  });

  it("toString includes all relevant parts", () => {
    const err = new CodatError({
      type: "not_found",
      message: "Not found",
      statusCode: 404,
      correlationId: "corr-abc",
    });
    const str = err.toString();
    expect(str).toContain("not_found");
    expect(str).toContain("HTTP 404");
    expect(str).toContain("Not found");
    expect(str).toContain("corr-abc");
  });
});

describe("errorFromResponse", () => {
  function makeHeaders(entries: Record<string, string> = {}): Headers {
    return new Headers(entries);
  }

  it("maps 404 to not_found", () => {
    const err = errorFromResponse(
      404,
      { message: "Company not found", correlationId: "c1" },
      makeHeaders(),
    );
    expect(err.type).toBe("not_found");
    expect(err.statusCode).toBe(404);
    expect(err.message).toBe("Company not found");
    expect(err.correlationId).toBe("c1");
  });

  it("maps 401 to unauthorized", () => {
    const err = errorFromResponse(401, {}, makeHeaders());
    expect(err.type).toBe("unauthorized");
  });

  it("maps 429 to rate_limited with Retry-After", () => {
    const err = errorFromResponse(429, {}, makeHeaders({ "retry-after": "30" }));
    expect(err.type).toBe("rate_limited");
    expect(err.retryAfterMs).toBe(30_000);
  });

  it("maps 503 to service_unavailable", () => {
    const err = errorFromResponse(503, {}, makeHeaders());
    expect(err.type).toBe("service_unavailable");
  });

  it("maps 500 to server_error", () => {
    const err = errorFromResponse(500, {}, makeHeaders());
    expect(err.type).toBe("server_error");
  });

  it("falls back to HTTP status string if no message", () => {
    const err = errorFromResponse(404, {}, makeHeaders());
    expect(err.message).toBe("HTTP 404");
  });

  it("extracts message from error field", () => {
    const err = errorFromResponse(400, { error: "Invalid field" }, makeHeaders());
    expect(err.message).toBe("Invalid field");
  });
});

describe("errorFromException", () => {
  it("passes through CodatError unchanged", () => {
    const original = new CodatError({ type: "timeout", message: "timed out" });
    expect(errorFromException(original)).toBe(original);
  });

  it("wraps AbortError as abort type", () => {
    const abort = new DOMException("Request aborted", "AbortError");
    const err = errorFromException(abort);
    expect(err.type).toBe("abort");
  });

  it("wraps TypeError as network_error", () => {
    const te = new TypeError("Failed to fetch");
    const err = errorFromException(te);
    expect(err.type).toBe("network_error");
  });

  it("wraps unknown error with original as cause", () => {
    const raw = new Error("Something strange");
    const err = errorFromException(raw);
    expect(err.type).toBe("unknown");
    expect(err.cause).toBe(raw);
  });

  it("handles non-Error values", () => {
    const err = errorFromException("string error");
    expect(err.type).toBe("unknown");
    expect(err.message).toBe("string error");
  });
});
