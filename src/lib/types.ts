// Core domain types for the SearchNodes internal portal.
// Column names mirror the CONTROL spreadsheet's "Orders" tab headers exactly,
// so the Sheets reader can map by header name instead of position.

export type Role = "admin" | "sales" | "processor" | "outreacher" | "accountant";

/**
 * A team member account, created and managed entirely by an admin through the
 * in-app "Manage Team" panel. Stored in Postgres (see src/lib/db.ts /
 * src/lib/users.ts) — there is no email allow-list anymore.
 */
export interface TeamUser {
  id: string;
  /** URL-safe, unique, auto-generated from name (e.g. "ali", "amna"). Used for the personalized /u/[slug] landing page. */
  slug: string;
  name: string;
  /** Unique login username (not necessarily an email). */
  username: string;
  /** bcrypt hash — never the plaintext password. */
  passwordHash: string;
  /** One or more roles this account holds. Order matters: first is the default/primary role. */
  roles: Role[];
  /**
   * If this account has more than one role, whether they're allowed to switch
   * between role views themselves. Admin-controlled per person (e.g. Ali can
   * switch between Outreacher/Processor; someone else with 2 roles might not
   * be given the switcher and instead just always lands on their primary role).
   */
  allowRoleSwitch: boolean;
  /** For sales persons: which per-person order sheet / name this maps to (e.g. "Amna"). */
  salesPersonName?: string;
  /**
   * Sales accounts never see cost price by default — an admin turns this on
   * per person if that specific sales person should see it. Irrelevant for
   * other roles (processor always sees cost; admin/accountant always do too).
   */
  canViewCostPrice: boolean;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export type ProcessingStatus =
  | "Not started"
  | "Writing article"
  | "In progress"
  | "Waiting for advance payment"
  | "Waiting for new deal"
  | "Live"
  | "Request rejected"
  | string; // other similar values allowed

export type SalesStatus = "New" | "Live - please check" | "Completed" | "Issue" | string;

export type PaymentStatus = "Pending" | "Done" | "Advance requested" | string;

export type IncentivePaidFlag = "Not paid" | "Paid" | "No incentive" | string;

export type SalesIncentiveStatus = "Earned" | "Payable" | "Paid" | string;

export type DealType = "Direct deal" | "Via vendor" | "Linkvista" | string;

export type LostLinkVerdict = "Not checked" | "Really lost" | "Script mistake" | "Fixed";

export type LinkCheckStatus = "OK" | "REMOVED" | "CHANGED" | "PAGE DOWN" | string;

/**
 * One row from the CONTROL spreadsheet's "Orders" tab (47 columns).
 * Field names are camelCase versions of the header names for ergonomics;
 * the Sheets reader is the single place that maps header text -> these fields.
 */
export interface Order {
  orderId: string; // e.g. SN-00001
  orderDate: string; // ISO date
  salesPerson: string;
  client: string;
  website: string;
  linkType: string;
  targetUrl: string;
  anchorText: string;
  clientArticleDetails: string;
  sellPrice: number; // USD
  processor: string;
  processingStatus: ProcessingStatus;
  dealType: DealType;
  vendorName: string;
  vendorContact: string;
  costPrice: number; // USD (processor-visible only)
  liveUrl: string;
  liveDate: string | null; // ISO date
  processorNotes: string;
  salesStatus: SalesStatus;
  salesNotes: string;
  profit: number; // USD, sellPrice - costPrice (never shown to processors)
  month: string; // legacy "month" label from sheet, not necessarily the pay-month cycle
  incentivePkr: number;
  ageDays: number;
  lastUpdated: string; // ISO date
  invoiceFromVendor: string;
  paymentToVendor: PaymentStatus;
  paymentFromClient: PaymentStatus;
  invoiceToClient: string;
  incentivePaid: IncentivePaidFlag;
  adminCheck: string;
  adminNote: string;
  linkStatus: LinkCheckStatus;
  lastLinkCheck: string | null; // ISO date
  linkCheckNote: string;
  writing: string;
  salesIncentivePercent: number;
  salesIncentiveUsd: number;
  salesIncentiveStatus: SalesIncentiveStatus;
  salesIncentivePaidPkr: number;
  pkrRateUsed: number;
  salesPayoutMonth: string;
  clientPaidDate: string | null; // ISO date
  salesMonth: string;
  salesIncentivePaidFlag: IncentivePaidFlag;
  processorIncentivePaidFlag: IncentivePaidFlag;
}

export interface LostLink {
  orderId: string;
  website: string;
  liveUrl: string;
  client: string;
  salesPerson: string;
  statusFound: "REMOVED" | "CHANGED" | "PAGE DOWN";
  dateFlagged: string;
  verdict: LostLinkVerdict;
  note: string;
}

/** A "pay month" window, running 10th to 10th. */
export interface PayMonth {
  /** Label, e.g. "11 Nov to 10 Dec" */
  label: string;
  /** Month the cycle ENDS in (that's the month label per spec), 1-12 */
  endMonth: number;
  endYear: number;
  startDate: string; // ISO date, the 10th (exclusive start technically the 11th, see business-rules)
  endDate: string; // ISO date, the 10th
}
