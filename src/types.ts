declare const __brand: unique symbol;
type Brand<T, B extends string> = T & { [__brand]: B };
export type CompanyId = Brand<string, "CompanyId">;
export type ConnectionId = Brand<string, "ConnectionId">;
export type PushOperationKey = Brand<string, "PushOperationKey">;
export type DatasetId = Brand<string, "DatasetId">;
export type WebhookId = Brand<string, "WebhookId">;
export type ApiKeyId = Brand<string, "ApiKeyId">;
export type SyncId = Brand<string, "SyncId">;
export const asCompanyId = (s: string): CompanyId => s as CompanyId;
export const asConnectionId = (s: string): ConnectionId => s as ConnectionId;
export const asPushOperationKey = (s: string): PushOperationKey => s as PushOperationKey;

export interface PageOpts {
  page?: number;
  pageSize?: number;
  query?: string;
  orderBy?: string;
}
export interface PaginatedResponse<T> {
  results: T[];
  pageNumber: number;
  pageSize: number;
  totalResults: number;
  hasMore: boolean;
  totalPages: number;
}
export type PushOperationStatus = "Pending" | "Processing" | "Success" | "Failed" | "TimedOut";
export interface PushOperationValidation {
  errors: Array<{ field?: string; message: string; ref?: string }>;
  warnings: Array<{ field?: string; message: string; ref?: string }>;
}
export interface PushOperation {
  pushOperationKey: PushOperationKey;
  companyId: CompanyId;
  dataConnectionId: ConnectionId;
  dataType: string;
  status: PushOperationStatus;
  requestedOnUtc: string;
  completedOnUtc?: string;
  errorMessage?: string;
  validation: PushOperationValidation;
  changes: Array<{ type: string; recordRef?: { id: string; dataType: string } }>;
  data?: { id?: string };
  timeoutInMinutes?: number;
}
export interface CompanyTags {
  [key: string]: string;
}
export interface Company {
  id: CompanyId;
  name: string;
  description?: string;
  redirect: string;
  status: "Active" | "Archived";
  platform?: string;
  created?: string;
  createdByUserName?: string;
  lastSync?: string;
  tags?: CompanyTags;
  dataConnections?: Connection[];
}
export type ConnectionStatus = "Linked" | "Deauthorized" | "Unlinked" | "PendingAuth" | "Expired";
export interface ConnectionError {
  statusCode?: string;
  statusText?: string;
  errorMessage?: string;
  erroredOnUtc?: string;
}
export interface Connection {
  id: ConnectionId;
  integrationId: string;
  integrationKey: string;
  sourceId?: string;
  platformName: string;
  linkUrl?: string;
  status: ConnectionStatus;
  lastSync?: string;
  created?: string;
  sourceType?: "Accounting" | "Banking" | "Commerce" | "Other";
  dataConnectionErrors?: ConnectionError[];
}
export type DataSyncStatus =
  | "Complete"
  | "FetchError"
  | "NotSupported"
  | "ProcessingQueued"
  | "Processing"
  | "ValidationError"
  | "AuthError"
  | "Unknown"
  | "Initial";
export interface DataTypeStatus {
  dataType: string;
  currentStatus: DataSyncStatus;
  lastSuccessfulSync?: string;
  latestSyncId?: string;
  latestSuccessfulSyncId?: string;
}
export interface Ref {
  id: string;
  name?: string;
}
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface AccountRef extends Ref {}
export interface CustomerRef extends Ref {
  companyName?: string;
}
export interface SupplierRef extends Ref {
  supplierName?: string;
}
export interface TrackingRef {
  id: string;
  dataType?: string;
  name?: string;
}
export interface Address {
  type?: "Billing" | "Delivery" | "Unknown";
  line1?: string;
  line2?: string;
  city?: string;
  region?: string;
  country?: string;
  postalCode?: string;
}
export interface Contact {
  name?: string;
  email?: string;
  phone?: Array<{ number: string; type?: string }>;
  status?: "Active" | "Archived" | "Unknown";
  modifiedDate?: string;
}
export interface MoneyAmount {
  currency?: string;
  value: number;
}
export interface LineItem {
  description?: string;
  unitAmount?: number;
  quantity?: number;
  discountAmount?: number;
  discountPercentage?: number;
  subTotal?: number;
  taxAmount?: number;
  totalAmount?: number;
  accountRef?: AccountRef;
  taxRateRef?: Ref;
  itemRef?: Ref;
  trackingCategoryRefs?: TrackingRef[];
  isDirectCost?: boolean;
}
export interface PaymentAllocation {
  payment: {
    accountRef?: AccountRef;
    currency?: string;
    currencyRate?: number;
    id?: string;
    note?: string;
    paidOnDate?: string;
    reference?: string;
    totalAmount?: number;
  };
  allocation: {
    allocatedOnDate?: string;
    currency?: string;
    currencyRate?: number;
    totalAmount?: number;
  };
}
export type InvoiceStatus =
  | "Draft"
  | "Submitted"
  | "PartiallyPaid"
  | "Paid"
  | "Void"
  | "Open"
  | "Unknown";
export interface Invoice {
  id: string;
  invoiceNumber?: string;
  status: InvoiceStatus;
  issueDate?: string;
  dueDate?: string;
  paidOnDate?: string;
  currency?: string;
  currencyRate?: number;
  totalAmount?: number;
  totalTaxAmount?: number;
  amountDue?: number;
  subTotal?: number;
  totalDiscount?: number;
  customerRef?: CustomerRef;
  lineItems?: LineItem[];
  paymentAllocations?: PaymentAllocation[];
  modifiedDate?: string;
  sourceModifiedDate?: string;
  note?: string;
}
export interface Bill {
  id: string;
  reference?: string;
  status: "Open" | "PartiallyPaid" | "Paid" | "Void" | "Draft" | "Unknown";
  issueDate?: string;
  dueDate?: string;
  currency?: string;
  currencyRate?: number;
  totalAmount?: number;
  taxAmount?: number;
  amountDue?: number;
  subTotal?: number;
  supplierRef?: SupplierRef;
  lineItems?: LineItem[];
  paymentAllocations?: PaymentAllocation[];
  modifiedDate?: string;
  sourceModifiedDate?: string;
  note?: string;
}
export interface Customer {
  id: string;
  customerName?: string;
  status: "Active" | "Archived" | "Unknown";
  defaultCurrency?: string;
  emailAddress?: string;
  phone?: string;
  addresses?: Address[];
  contacts?: Contact[];
  taxNumber?: string;
  registrationNumber?: string;
  modifiedDate?: string;
  sourceModifiedDate?: string;
}
export interface Supplier {
  id: string;
  supplierName?: string;
  status: "Active" | "Archived" | "Unknown";
  defaultCurrency?: string;
  emailAddress?: string;
  phone?: string;
  addresses?: Address[];
  contacts?: Contact[];
  taxNumber?: string;
  registrationNumber?: string;
  modifiedDate?: string;
  sourceModifiedDate?: string;
}
export interface Account {
  id: string;
  nominalCode?: string;
  name?: string;
  description?: string;
  fullyQualifiedCategory?: string;
  fullyQualifiedName?: string;
  currency?: string;
  currentBalance?: number;
  type?: "Asset" | "Liability" | "Equity" | "Income" | "Expense" | "Unknown";
  status?: "Active" | "Archived" | "Pending" | "Unknown";
  isBankAccount?: boolean;
  modifiedDate?: string;
  sourceModifiedDate?: string;
}
export interface BankAccount {
  id: string;
  accountName?: string;
  accountNumber?: string;
  sortCode?: string;
  accountType?: "Checking" | "Savings" | "Loan" | "Unknown" | "CreditCard";
  balance?: number;
  availableBalance?: number;
  currency?: string;
  iBan?: string;
  institution?: string;
  nominalCode?: string;
  overdraftLimit?: number;
  modifiedDate?: string;
  sourceModifiedDate?: string;
}
export interface BankTransaction {
  id: string;
  accountId?: string;
  date?: string;
  description?: string;
  amount?: number;
  balance?: number;
  currency?: string;
  currencyRate?: number;
  counterparty?: string;
  reference?: string;
  transactionType?: string;
  modifiedDate?: string;
  sourceModifiedDate?: string;
}
export interface Payment {
  id: string;
  paymentMethodRef?: Ref;
  accountRef?: AccountRef;
  currency?: string;
  currencyRate?: number;
  date?: string;
  note?: string;
  totalAmount?: number;
  customerRef?: CustomerRef;
  lines?: Array<{
    amount: number;
    links?: Array<{ type: string; id?: string; amount?: number; currencyRate?: number }>;
  }>;
  modifiedDate?: string;
  sourceModifiedDate?: string;
}
export interface TaxRate {
  id: string;
  name?: string;
  code?: string;
  effectiveTaxRate?: number;
  totalTaxRate?: number;
  components?: Array<{
    name: string;
    rate?: number;
    isCompound?: boolean;
    accountRef?: AccountRef;
  }>;
  status?: "Active" | "Archived" | "Unknown";
  modifiedDate?: string;
  sourceModifiedDate?: string;
}
export interface TrackingCategory {
  id: string;
  modifiedDate?: string;
  sourceModifiedDate?: string;
  name?: string;
  parentId?: string;
  hasChildren?: boolean;
  status?: "Active" | "Archived" | "Unknown";
}
export interface Item {
  id: string;
  name?: string;
  code?: string;
  isBillItem?: boolean;
  isInvoiceItem?: boolean;
  itemStatus?: "Active" | "Archived" | "Unknown";
  type?: "Inventory" | "NonInventory" | "Service" | "Unknown";
  modifiedDate?: string;
  sourceModifiedDate?: string;
}
export interface PurchaseOrder {
  id: string;
  purchaseOrderNumber?: string;
  issueDate?: string;
  deliveryDate?: string;
  currency?: string;
  currencyRate?: number;
  totalAmount?: number;
  totalTaxAmount?: number;
  totalDiscount?: number;
  status?: "Draft" | "Open" | "Closed" | "Void" | "Unknown";
  supplierRef?: SupplierRef;
  lineItems?: LineItem[];
  note?: string;
  modifiedDate?: string;
  sourceModifiedDate?: string;
}
export interface Transfer {
  id: string;
  date?: string;
  from?: { accountRef?: AccountRef; currency?: string; amount?: number };
  to?: { accountRef?: AccountRef; currency?: string; amount?: number };
  description?: string;
  modifiedDate?: string;
  sourceModifiedDate?: string;
}
export interface JournalEntry {
  id: string;
  description?: string;
  postedOn?: string;
  createdOn?: string;
  journalRef?: Ref;
  journalLines?: JournalLine[];
  modifiedDate?: string;
  sourceModifiedDate?: string;
}
export interface JournalLine {
  description?: string;
  netAmount: number;
  currency?: string;
  currencyRate?: number;
  accountRef?: AccountRef;
}
export interface CreditNote {
  id: string;
  creditNoteNumber?: string;
  status?: "Draft" | "Submitted" | "PartiallyPaid" | "Paid" | "Void" | "Unknown";
  issueDate?: string;
  currency?: string;
  currencyRate?: number;
  totalAmount?: number;
  totalTaxAmount?: number;
  remainingCredit?: number;
  lineItems?: LineItem[];
  customerRef?: CustomerRef;
  paymentAllocations?: PaymentAllocation[];
  modifiedDate?: string;
  sourceModifiedDate?: string;
}
export interface CompanyInfo {
  companyName?: string;
  accountingPlatformRef?: string;
  companyLegalName?: string;
  addresses?: Address[];
  baseCurrency?: string;
  financialYearStartMonth?: number;
  taxNumber?: string;
  registrationNumber?: string;
}
export interface BankFeedSourceAccount {
  id: string;
  accountName?: string;
  accountNumber?: string;
  accountType?: string;
  balance?: number;
  currency?: string;
  feedStartDate?: string;
  modifiedDate?: string;
  status?: "Active" | "Inactive";
}
export interface BankFeedTransaction {
  id: string;
  date: string;
  description?: string;
  amount: number;
  balance?: number;
  currency?: string;
  currencyRate?: number;
  counterparty?: string;
  reference?: string;
  transactionType?: string;
}
export type ExpenseTransactionType =
  | "payment"
  | "refund"
  | "reward"
  | "chargeback"
  | "transferIn"
  | "transferOut"
  | "adjustmentIn"
  | "adjustmentOut";
export interface ExpenseLineItem {
  description?: string;
  netAmount: number;
  taxAmount?: number;
  taxRateRef?: Ref;
  accountRef: Ref;
  trackingRefs?: Array<{ id: string; dataType?: string }>;
}
export interface ExpenseTransaction {
  id: string;
  type: ExpenseTransactionType;
  issueDate: string;
  currency: string;
  currencyRate?: number;
  merchantName?: string;
  notes?: string;
  contactRef?: { id: string; type: "Customer" | "Supplier" };
  lineItems: ExpenseLineItem[];
}
export interface ExpenseSync {
  syncId: SyncId;
  companyId: CompanyId;
  dataType: string;
  status: "Queued" | "Processing" | "Complete" | "Failed" | "Completed";
  initialisedDateUtc?: string;
  completedDateUtc?: string;
  transactionCount?: number;
  successfulTransactionCount?: number;
  failedTransactionCount?: number;
}
export interface WebhookConsumer {
  id: WebhookId;
  name?: string;
  companyId?: CompanyId;
  url: string;
  status?: "Active" | "Inactive";
  eventTypes?: string[];
  type?: string;
  createdDate?: string;
}
export interface WebhookPayload {
  id: string;
  eventType: string;
  generatedDate: string;
  companyId?: CompanyId;
  dataConnectionId?: ConnectionId;
  data?: Record<string, unknown>;
}
export interface ApiKey {
  id: ApiKeyId;
  name: string;
  apiKey?: string;
  keyFragment?: string;
  createdDate?: string;
  createdByUserId?: string;
}
export interface FinancialStatementPeriodOpts {
  periodLength?: number;
  periodsToCompare?: number;
  startMonth?: string;
}
export interface ReportComponent {
  name?: string;
  value?: number;
  items?: ReportComponent[];
}
export interface FinancialStatement {
  currency?: string;
  reports: Array<{
    date: string;
    income?: ReportComponent;
    costOfSales?: ReportComponent;
    grossProfit?: ReportComponent;
    otherExpenses?: ReportComponent;
    netProfit?: ReportComponent;
    assets?: ReportComponent;
    liabilities?: ReportComponent;
    equity?: ReportComponent;
    operating?: ReportComponent;
    investing?: ReportComponent;
    financing?: ReportComponent;
    netChange?: ReportComponent;
  }>;
}
export interface SupplementalDataConfig {
  dataType: string;
  requiredData: Record<
    string,
    { description?: string; pullData: Record<string, string>; pushData: Record<string, string> }
  >;
}
export interface SyncSettings {
  companyId: CompanyId;
  settings: Array<{
    dataType: string;
    fetchOnFirstLink?: boolean;
    syncSchedule?: number;
    syncOrder?: number;
    syncFromUtc?: string;
    syncFromWindow?: number;
    monthsToSync?: number;
    isLocked?: boolean;
  }>;
  overridesDefaults?: boolean;
}
