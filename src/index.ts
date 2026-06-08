// Main client
export { CodatClient } from "./client";
export type {
  AccountingNamespace,
  BankFeedsNamespace,
  BillPayNamespace,
  ExpensesNamespace,
  LendingNamespace,
  PlatformNamespace,
} from "./client";

// Configuration
export { resolveConfig, buildAuthHeader, buildUserAgent } from "./config";
export type { CodatConfig, CodatConfigInput } from "./config";

// Errors
export { CodatError, errorFromResponse, errorFromException } from "./error";
export type { CodatErrorType } from "./error";

// Pagination
export {
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_SIZE,
  PageIterator,
  buildPageParams,
  fetchAll,
  normalisePageResponse,
  paginate,
} from "./pagination";
export type { PageFetcher, PaginatedResponse } from "./pagination";

// Query builder
export { QueryBuilder, OPERATORS, fromObject, where } from "./query-builder";
export type { QueryOperator, QueryValue } from "./query-builder";

// HTTP
export type { HttpMethod, HttpResponse, RequestOptions, TelemetryHooks } from "./http";

// All types
export type {
  Account,
  Address,
  ApiKey,
  ApiKeyId,
  BankAccount,
  BankFeedSourceAccount,
  BankFeedTransaction,
  BankTransaction,
  Bill,
  Company,
  CompanyId,
  CompanyInfo,
  CompanyTags,
  Connection,
  ConnectionError,
  ConnectionId,
  ConnectionStatus,
  Contact,
  CreditNote,
  Customer,
  DataSyncStatus,
  DataTypeStatus,
  DatasetId,
  ExpenseLineItem,
  ExpenseSync,
  ExpenseTransaction,
  ExpenseTransactionType,
  FinancialStatement,
  FinancialStatementPeriodOpts,
  Invoice,
  InvoiceStatus,
  Item,
  JournalEntry,
  JournalLine,
  LineItem,
  MoneyAmount,
  PageOpts,
  Payment,
  PaymentAllocation,
  PurchaseOrder,
  PushOperation,
  PushOperationKey,
  PushOperationStatus,
  PushOperationValidation,
  Ref,
  SupplementalDataConfig,
  Supplier,
  SupplierRef,
  SyncId,
  SyncSettings,
  TaxRate,
  TrackingCategory,
  TrackingRef,
  Transfer,
  WebhookConsumer,
  WebhookId,
  WebhookPayload,
  asCompanyId,
  asConnectionId,
  asPushOperationKey,
} from "./types";
