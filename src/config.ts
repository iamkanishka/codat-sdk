import { z } from "zod";
import type { TelemetryHooks } from "./http";

// Separate the fetch option from Zod-validated fields
// to avoid Zod wrapping the function and potentially altering the Response
const configBaseSchema = z.object({
  apiKey: z.string().min(1).optional(),
  baseUrl: z.string().url().default("https://api.codat.io"),
  timeoutMs: z.number().int().positive().default(30_000),
  maxRetries: z.number().int().min(0).max(10).default(3),
  retryBaseDelayMs: z.number().int().positive().default(500),
  retryMaxDelayMs: z.number().int().positive().default(10_000),
  rateLimitRetryDelayMs: z.number().int().positive().default(60_000),
  userAgentSuffix: z.string().optional(),
  defaultHeaders: z.record(z.string()).default({}),
});

export interface CodatConfigInput extends z.input<typeof configBaseSchema> {
  fetch?: typeof globalThis.fetch;
  hooks?: TelemetryHooks;
}

export interface CodatConfig extends z.output<typeof configBaseSchema> {
  fetch?: typeof globalThis.fetch;
  hooks?: TelemetryHooks;
}

const PKG_VERSION = "0.1.0";

export function resolveConfig(input: CodatConfigInput = {}): CodatConfig {
  const { fetch, hooks, ...rest } = input;
  const parsed = configBaseSchema.parse({ ...rest, apiKey: rest.apiKey ?? getEnvApiKey() });
  return {
    ...parsed,
    ...(fetch != null && { fetch }),
    ...(hooks != null && { hooks }),
  };
}

export function buildAuthHeader(config: CodatConfig): string {
  const key = config.apiKey;
  if (key == null || key === "")
    throw new Error(
      "No Codat API key found. Provide via CodatClient({ apiKey }) or CODAT_API_KEY env var.",
    );
  return `Basic ${btoa(key)}`;
}

export function buildUserAgent(config: CodatConfig): string {
  const suffix = config.userAgentSuffix != null ? ` ${config.userAgentSuffix}` : "";
  return `codat-ts/${PKG_VERSION} ${getRuntimeVersion()}${suffix}`;
}

function getEnvApiKey(): string | undefined {
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- cross-environment guard (browser vs Node.js)
  if (typeof process !== "undefined" && process.env != null) return process.env["CODAT_API_KEY"];
  return undefined;
}

function getRuntimeVersion(): string {
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- cross-environment guard (browser vs Node.js)
  if (typeof process !== "undefined" && process.versions?.node != null)
    return `node/${process.versions.node}`;
  return "browser";
}
