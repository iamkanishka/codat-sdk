import { CodatError } from "../error";
import type { PageIterator } from "../pagination";
import { Resource } from "../resource";
import type {
  CompanyId,
  PageOpts,
  PaginatedResponse,
  PushOperation,
  PushOperationKey,
  PushOperationStatus,
} from "../types";

export interface PollUntilDoneOptions {
  /** How often to poll in milliseconds. Default: 1000. */
  pollIntervalMs?: number;
  /** Maximum time to wait in milliseconds. Default: 300_000 (5 min). */
  timeoutMs?: number;
  /** Callback invoked on each poll. */
  onPoll?: (operation: PushOperation) => void;
  signal?: AbortSignal;
}

const TERMINAL_STATUSES: Set<PushOperationStatus> = new Set(["Success", "Failed", "TimedOut"]);

export class PushOperations extends Resource {
  /**
   * Lists all push operations for a company.
   */
  async list(
    companyId: CompanyId | string,
    opts: PageOpts = {},
  ): Promise<PaginatedResponse<PushOperation>> {
    return this.listPage<PushOperation>(`/companies/${companyId}/push`, opts);
  }

  /**
   * Streams all push operations for a company.
   */
  iterate(companyId: CompanyId | string, opts: PageOpts = {}): PageIterator<PushOperation> {
    return super.httpIterate<PushOperation>(`/companies/${companyId}/push`, opts);
  }

  /**
   * Returns a single push operation by its key.
   */
  async get(
    companyId: CompanyId | string,
    pushOperationKey: PushOperationKey | string,
    signal?: AbortSignal,
  ): Promise<PushOperation> {
    const { data } = await super.httpGet<PushOperation>(
      `/companies/${companyId}/push/${pushOperationKey}`,
      undefined,
      signal,
    );
    return data;
  }

  /**
   * Polls a push operation until it reaches a terminal state
   * (`Success`, `Failed`, or `TimedOut`).
   *
   * @example
   * ```ts
   * const { data: invoice } = await client.accounting.invoices.create(
   *   companyId, connectionId, invoiceBody
   * );
   * const completed = await client.platform.pushOperations.pollUntilDone(
   *   companyId,
   *   invoice.pushOperationKey,
   *   { timeoutMs: 60_000, onPoll: (op) => console.log(op.status) },
   * );
   * if (completed.status === "Success") {
   *   console.log("Invoice ID:", completed.data?.id);
   * }
   * ```
   */
  async pollUntilDone(
    companyId: CompanyId | string,
    pushOperationKey: PushOperationKey | string,
    opts: PollUntilDoneOptions = {},
  ): Promise<PushOperation> {
    const { pollIntervalMs = 1_000, timeoutMs = 300_000, onPoll, signal } = opts;

    const deadline = Date.now() + timeoutMs;

    while (true) {
      if (signal?.aborted === true) {
        throw new CodatError({ type: "abort", message: "pollUntilDone aborted" });
      }

      const operation = await this.get(companyId, pushOperationKey, signal);
      onPoll?.(operation);

      if (TERMINAL_STATUSES.has(operation.status)) {
        return operation;
      }

      if (Date.now() + pollIntervalMs > deadline) {
        throw new CodatError({
          type: "timeout",
          message: `Push operation ${pushOperationKey} did not complete within ${timeoutMs}ms. Last status: ${operation.status}`,
        });
      }

      await sleep(pollIntervalMs, signal);
    }
  }
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted === true) {
      reject(new CodatError({ type: "abort", message: "aborted" }));
      return;
    }

    const timer = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(new CodatError({ type: "abort", message: "aborted during poll" }));
    });
  });
}
