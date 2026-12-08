import type { Order, LostLink } from "./types";

// Placeholder data so pages render before the real Google Sheets service account
// is wired up. Shape matches the 47-column Orders schema from the CONTROL sheet.
// This file is NOT used once SHEETS_SERVICE_ACCOUNT_* env vars are set (see sheets.ts).

const SALES_PEOPLE = ["Amna", "Ahmad"];
const PROCESSORS = ["Ali", "Inaam"];
const CLIENTS = ["Nomadico", "BlueTree", "OpenSein", "Osman Co", "Kotryna Parts"];
const WEBSITES = [
  "techinsights.com",
  "homeimprovement-daily.com",
  "lawreview-online.com",
  "travelnomad.blog",
  "financepulse.net",
];
const DEAL_TYPES = ["Direct deal", "Via vendor", "Linkvista"];

function daysAgo(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
}

function pick<T>(arr: T[], i: number): T {
  return arr[i % arr.length];
}

export function generateMockOrders(count = 40): Order[] {
  const orders: Order[] = [];
  for (let i = 1; i <= count; i++) {
    const sellPrice = 150 + ((i * 37) % 350);
    const costPrice = Math.round(sellPrice * (0.35 + ((i % 5) * 0.05)));
    const profit = sellPrice - costPrice;
    const age = (i * 3) % 20;
    const isLive = i % 3 !== 0;
    const clientDone = i % 4 === 0;
    const vendorDone = i % 3 === 0;
    const dealType = pick(DEAL_TYPES, i);
    const salesPerson = pick(SALES_PEOPLE, i);
    const processor = pick(PROCESSORS, i);

    orders.push({
      orderId: `SN-${String(i).padStart(5, "0")}`,
      orderDate: daysAgo(age + 5),
      salesPerson,
      client: pick(CLIENTS, i),
      website: pick(WEBSITES, i),
      linkType: i % 2 === 0 ? "Guest post" : "Niche edit",
      targetUrl: `https://client${i}.example.com/page`,
      anchorText: `best service ${i}`,
      clientArticleDetails: `Article draft notes for order ${i}`,
      sellPrice,
      processor,
      processingStatus: isLive
        ? "Live"
        : pick(["Writing article", "In progress", "Waiting for advance payment", "Waiting for new deal"], i),
      dealType,
      vendorName: dealType === "Direct deal" ? "-" : `Vendor ${i % 7}`,
      vendorContact: dealType === "Direct deal" ? "-" : `vendor${i % 7}@example.com`,
      costPrice,
      liveUrl: isLive ? `https://${pick(WEBSITES, i)}/article-${i}` : "",
      liveDate: isLive ? daysAgo(age) : null,
      processorNotes: "",
      salesStatus: isLive ? (i % 5 === 0 ? "Issue" : "Live - please check") : "New",
      salesNotes: "",
      profit,
      month: "Dec",
      incentivePkr: dealType === "Direct deal" ? 2000 : dealType === "Via vendor" ? 1500 : 1000,
      ageDays: age,
      lastUpdated: daysAgo(Math.max(0, age - 1)),
      invoiceFromVendor: vendorDone ? "Received" : "Pending",
      paymentToVendor: vendorDone ? "Done" : i % 9 === 0 ? "Advance requested" : "Pending",
      paymentFromClient: clientDone ? "Done" : i % 10 === 0 ? "Advance requested" : "Pending",
      invoiceToClient: clientDone ? "Sent" : "Not sent",
      incentivePaid: clientDone && vendorDone ? "Paid" : "Not paid",
      adminCheck: isLive ? "Checked" : "-",
      adminNote: "",
      linkStatus: isLive ? "OK" : "OK",
      lastLinkCheck: isLive ? daysAgo(1) : null,
      linkCheckNote: "",
      writing: i % 2 === 0 ? "Done" : "In progress",
      salesIncentivePercent: 10,
      salesIncentiveUsd: Math.round(profit * 0.1),
      salesIncentiveStatus: clientDone ? "Payable" : "Earned",
      salesIncentivePaidPkr: clientDone && vendorDone ? Math.round(profit * 0.1 * 280) : 0,
      pkrRateUsed: 280,
      salesPayoutMonth: "December",
      clientPaidDate: clientDone ? daysAgo(1) : null,
      salesMonth: "December",
      salesIncentivePaidFlag: clientDone && vendorDone ? "Paid" : "Not paid",
      processorIncentivePaidFlag: vendorDone ? "Paid" : "Not paid",
    });
  }
  return orders;
}

export function generateMockLostLinks(): LostLink[] {
  return [
    {
      orderId: "SN-00007",
      website: "techinsights.com",
      liveUrl: "https://techinsights.com/article-7",
      client: "Nomadico",
      salesPerson: "Amna",
      statusFound: "REMOVED",
      dateFlagged: daysAgo(3),
      verdict: "Not checked",
      note: "",
    },
    {
      orderId: "SN-00015",
      website: "financepulse.net",
      liveUrl: "https://financepulse.net/article-15",
      client: "OpenSein",
      salesPerson: "Ahmad",
      statusFound: "PAGE DOWN",
      dateFlagged: daysAgo(6),
      verdict: "Script mistake",
      note: "Site was under maintenance, confirmed back up",
    },
  ];
}
