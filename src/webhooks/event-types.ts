/**
 * All Codat webhook event type strings as typed constants.
 *
 * @example
 * ```ts
 * import { EventTypes } from "@codat/api-client/webhooks";
 *
 * handler.on(EventTypes.invoices.writeSuccessful, (payload) => { ... });
 * ```
 */

export const EventTypes = {
  /** Match all event types (catch-all). */
  all: "*",

  invoices: {
    writeSuccessful: "invoices.write.successful",
    writeUnsuccessful: "invoices.write.unsuccessful",
  },

  bills: {
    writeSuccessful: "bills.write.successful",
    writeUnsuccessful: "bills.write.unsuccessful",
  },

  customers: {
    writeSuccessful: "customers.write.successful",
    writeUnsuccessful: "customers.write.unsuccessful",
  },

  suppliers: {
    writeSuccessful: "suppliers.write.successful",
    writeUnsuccessful: "suppliers.write.unsuccessful",
  },

  accounts: {
    writeSuccessful: "accounts.write.successful",
    writeUnsuccessful: "accounts.write.unsuccessful",
  },

  payments: {
    writeSuccessful: "payments.write.successful",
    writeUnsuccessful: "payments.write.unsuccessful",
  },

  creditNotes: {
    writeSuccessful: "creditNotes.write.successful",
    writeUnsuccessful: "creditNotes.write.unsuccessful",
  },

  billPayments: {
    writeSuccessful: "billPayments.write.successful",
    writeUnsuccessful: "billPayments.write.unsuccessful",
  },

  journalEntries: {
    writeSuccessful: "journalEntries.write.successful",
    writeUnsuccessful: "journalEntries.write.unsuccessful",
  },

  purchaseOrders: {
    writeSuccessful: "purchaseOrders.write.successful",
    writeUnsuccessful: "purchaseOrders.write.unsuccessful",
  },

  bankAccounts: {
    writeSuccessful: "bankAccounts.write.successful",
    writeUnsuccessful: "bankAccounts.write.unsuccessful",
  },

  bankTransactions: {
    writeSuccessful: "bankTransactions.write.successful",
    writeUnsuccessful: "bankTransactions.write.unsuccessful",
  },

  bankFeedAccounts: {
    writeSuccessful: "bankFeedAccounts.write.successful",
    writeUnsuccessful: "bankFeedAccounts.write.unsuccessful",
  },

  data: {
    syncComplete: "data.sync.complete",
    syncFailed: "data.sync.failed",
    syncStatusChanged: "data.status.changed",
  },

  company: {
    dataConnectionStatusChanged: "company.dataConnectionStatusChanged",
    created: "company.created",
    deleted: "company.deleted",
  },

  expenses: {
    syncSuccessful: "expenses.sync.successful",
    syncFailed: "expenses.sync.failed",
  },

  client: {
    rateLimitReached: "client.rateLimit.reached",
    rateLimitApproaching: "client.rateLimit.approaching",
  },
} as const;

/** Union of all known Codat webhook event type strings. */
export type EventType = DeepValues<typeof EventTypes>;

/** All known event type strings as a flat array. */
export const ALL_EVENT_TYPES: string[] = Object.values(EventTypes).flatMap((group) => {
  if (typeof group === "string") return [group];
  return Object.values(group);
});

// ---------------------------------------------------------------------------
// Helper
// ---------------------------------------------------------------------------

type DeepValues<T> = T extends string
  ? T
  : T extends Record<string, unknown>
    ? { [K in keyof T]: DeepValues<T[K]> }[keyof T]
    : never;
