// Shared spec + validation for bulk order upload (Excel/CSV). Used both in
// the browser (to parse and preview an uploaded file) and in the server
// action (bulkCreateOrdersAction), since nothing a browser sends is trusted
// on its own — every row is re-validated server-side regardless of what the
// client already checked.

export type BulkOrderKey =
  | "client"
  | "website"
  | "linkType"
  | "sellPrice"
  | "salesPerson"
  | "targetUrl"
  | "anchorText"
  | "clientArticleDetails"
  | "salesNotes";

export interface BulkOrderColumn {
  /** Canonical header shown in the downloadable template. */
  header: string;
  key: BulkOrderKey;
  required: boolean;
  description: string;
  example: string;
}

/**
 * The columns a bulk-upload sheet should have. "Sales person" is only
 * actually required when an admin is uploading on behalf of others — a
 * sales rep's own upload always uses their own name regardless of what's in
 * that column (or whether it's there at all).
 */
export const BULK_ORDER_COLUMNS: BulkOrderColumn[] = [
  { header: "Client", key: "client", required: true, description: "Client name.", example: "Acme Co" },
  {
    header: "Website",
    key: "website",
    required: true,
    description: "The site the link will be placed on.",
    example: "example.com",
  },
  {
    header: "Deal type",
    key: "linkType",
    required: true,
    description: '"Guest post" or "Niche edit" — exactly one of the two.',
    example: "Guest post",
  },
  {
    header: "Sell price",
    key: "sellPrice",
    required: true,
    description: "Sell price in USD, numbers only (no $ sign).",
    example: "150",
  },
  {
    header: "Sales person",
    key: "salesPerson",
    required: false,
    description:
      "Only needed if an admin is uploading on behalf of someone else — a sales rep's own upload always uses their own name.",
    example: "Amna",
  },
  {
    header: "Target URL",
    key: "targetUrl",
    required: false,
    description: "The client's page the link should point to.",
    example: "https://acme.com/our-page",
  },
  {
    header: "Anchor text",
    key: "anchorText",
    required: false,
    description: "The anchor text to use for the link.",
    example: "best widgets",
  },
  {
    header: "Client article / Source page",
    key: "clientArticleDetails",
    required: false,
    description:
      "Guest post: a Google Doc link to the drafted article. Niche edit: the already-published page the link goes on.",
    example: "https://docs.google.com/document/d/…",
  },
  {
    header: "Details",
    key: "salesNotes",
    required: false,
    description: "Freeform notes — paste the whole link-insertion request here if useful.",
    example: "",
  },
];

/** Tolerant header matching: case/space-insensitive, with a few common synonyms. */
const HEADER_ALIASES: Record<string, BulkOrderKey> = {
  client: "client",
  "client name": "client",
  website: "website",
  site: "website",
  "deal type": "linkType",
  "link type": "linkType",
  type: "linkType",
  "sell price": "sellPrice",
  "sell price (usd)": "sellPrice",
  price: "sellPrice",
  "sales person": "salesPerson",
  salesperson: "salesPerson",
  sales: "salesPerson",
  "target url": "targetUrl",
  target: "targetUrl",
  "anchor text": "anchorText",
  anchor: "anchorText",
  "client article / source page": "clientArticleDetails",
  "client article": "clientArticleDetails",
  "source page": "clientArticleDetails",
  "article / source page": "clientArticleDetails",
  details: "salesNotes",
  notes: "salesNotes",
};

export interface ParsedBulkRow {
  /** 1-based, matching the row's position in the sheet (header row excluded). */
  rowNumber: number;
  client: string;
  website: string;
  linkType: string;
  targetUrl: string;
  anchorText: string;
  clientArticleDetails: string;
  salesNotes: string;
  sellPrice: number;
  salesPerson: string;
  errors: string[];
}

function normalizeHeader(h: string): string {
  return h.trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * Turns rows parsed from a spreadsheet (objects keyed by header text, e.g.
 * from SheetJS's sheet_to_json) into validated bulk-order rows. Unknown
 * columns are ignored; known ones are matched tolerant of case/spacing.
 * `requireSalesPerson` should be true only when an admin is uploading (a
 * sales rep's own upload never needs the column).
 */
export function parseBulkOrderRows(
  sheetRows: Record<string, unknown>[],
  requireSalesPerson: boolean
): ParsedBulkRow[] {
  return sheetRows.map((raw, idx) => {
    const byKey: Partial<Record<BulkOrderKey, string>> = {};
    for (const [rawHeader, value] of Object.entries(raw)) {
      const key = HEADER_ALIASES[normalizeHeader(rawHeader)];
      if (key && value != null && String(value).trim() !== "") {
        byKey[key] = String(value).trim();
      }
    }

    const errors: string[] = [];
    const client = byKey.client ?? "";
    const website = byKey.website ?? "";
    let linkType = byKey.linkType ?? "";
    const sellPriceRaw = byKey.sellPrice ?? "";
    const sellPrice = Number(sellPriceRaw.replace(/[^0-9.-]/g, ""));
    const salesPerson = byKey.salesPerson ?? "";

    if (!client) errors.push("Client is required.");
    if (!website) errors.push("Website is required.");
    if (!linkType) {
      errors.push('Deal type is required ("Guest post" or "Niche edit").');
    } else {
      const norm = linkType.toLowerCase();
      if (norm.startsWith("guest")) linkType = "Guest post";
      else if (norm.startsWith("niche")) linkType = "Niche edit";
      else errors.push(`Deal type "${linkType}" isn't recognized — use "Guest post" or "Niche edit".`);
    }
    if (!sellPriceRaw || !Number.isFinite(sellPrice) || sellPrice <= 0) {
      errors.push("Sell price must be a positive number.");
    }
    if (requireSalesPerson && !salesPerson) {
      errors.push("Sales person is required when uploading on behalf of others.");
    }

    return {
      rowNumber: idx + 1,
      client,
      website,
      linkType,
      targetUrl: byKey.targetUrl ?? "",
      anchorText: byKey.anchorText ?? "",
      clientArticleDetails: byKey.clientArticleDetails ?? "",
      salesNotes: byKey.salesNotes ?? "",
      sellPrice,
      salesPerson,
      errors,
    };
  });
}

/** Header row + one filled-in example row, for the downloadable template. */
export function buildTemplateRows(): (string | number)[][] {
  return [BULK_ORDER_COLUMNS.map((c) => c.header), BULK_ORDER_COLUMNS.map((c) => c.example)];
}

export const MAX_BULK_ROWS = 500;
