import type { WebhookPayload } from "../types";
import { verifyOrThrow, type VerifyOptions } from "./verifier";

export type WebhookEventHandler<T = WebhookPayload> = (
  payload: T,
  metadata: WebhookMetadata,
) => void | Promise<void>;

export interface WebhookMetadata {
  messageId: string;
  timestamp: number;
  attemptNumber?: number;
  eventType: string;
}

export type RoutePattern = string | RegExp | ((eventType: string) => boolean);

interface Route {
  pattern: RoutePattern;
  handler: WebhookEventHandler;
}

export class WebhookHandler {
  private readonly secret: string;
  private readonly routes: Route[] = [];
  private readonly verifyOpts: VerifyOptions;
  private fallback?: WebhookEventHandler;

  constructor(config: { secret: string; toleranceSeconds?: number }) {
    this.secret = config.secret;
    this.verifyOpts =
      config.toleranceSeconds !== undefined ? { toleranceSeconds: config.toleranceSeconds } : {};
  }

  on(pattern: RoutePattern | string[], handler: WebhookEventHandler): this {
    if (Array.isArray(pattern)) {
      for (const p of pattern) {
        this.routes.push({ pattern: p, handler });
      }
    } else {
      this.routes.push({ pattern, handler });
    }
    return this;
  }

  onUnmatched(handler: WebhookEventHandler): this {
    this.fallback = handler;
    return this;
  }

  async handle(rawBody: string, headers: Headers | Record<string, string>): Promise<void> {
    await verifyOrThrow(this.secret, rawBody, headers, this.verifyOpts);

    const payload = parsePayload(rawBody);
    const eventType = payload.eventType;
    const metadata = buildMetadata(headers, eventType);

    const matched = this.routes.filter((r) => matchesPattern(r.pattern, eventType));

    if (matched.length === 0) {
      if (this.fallback != null) await this.fallback(payload, metadata);
      return;
    }

    // matched handlers are void | Promise<void> — use Promise.all over the settled promises
    await Promise.all(matched.map((r) => Promise.resolve(r.handler(payload, metadata))));
  }
}

export function createFetchHandler(
  handler: WebhookHandler,
  onError?: (err: unknown) => Response,
): (req: Request) => Promise<Response> {
  return async (req: Request): Promise<Response> => {
    try {
      const rawBody = await req.text();
      await handler.handle(rawBody, req.headers);
      return Response.json({ ok: true });
    } catch (err) {
      if (onError != null) return onError(err);
      const message = err instanceof Error ? err.message : "Webhook error";
      return Response.json({ error: message }, { status: 400 });
    }
  };
}

function parsePayload(rawBody: string): WebhookPayload {
  try {
    return JSON.parse(rawBody) as WebhookPayload;
  } catch {
    throw new Error(`Failed to parse webhook payload as JSON: ${rawBody.slice(0, 200)}`);
  }
}

function buildMetadata(
  headers: Headers | Record<string, string>,
  eventType: string,
): WebhookMetadata {
  const get = (key: string): string | null => {
    if (headers instanceof Headers) return headers.get(key);
    const entry = Object.entries(headers).find(([k]) => k.toLowerCase() === key.toLowerCase());
    return entry?.[1] ?? null;
  };

  const messageId = get("svix-id") ?? get("webhook-id") ?? generateId();
  const ts = parseInt(get("svix-timestamp") ?? get("webhook-timestamp") ?? "0", 10);
  const attemptStr = get("svix-attempt-num");
  const attempt = attemptStr != null ? parseInt(attemptStr, 10) : NaN;

  const metadata: WebhookMetadata = { messageId, timestamp: ts, eventType };
  if (Number.isFinite(attempt)) metadata.attemptNumber = attempt;
  return metadata;
}

function matchesPattern(pattern: RoutePattern, eventType: string): boolean {
  if (typeof pattern === "string") return pattern === "*" || pattern === eventType;
  if (pattern instanceof RegExp) return pattern.test(eventType);
  return pattern(eventType);
}

function generateId(): string {
  return `msg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}
