"use client";

import type { ClientOrderView } from "@/lib/client-orders";
import { OutlineButton } from "../../ui";

/** Downloads the client's real order data as a CSV — same idea as the team
 *  portal's own exports, just scoped to what this client is allowed to see
 *  (ClientOrderView already excludes every internal/vendor field). */
export default function ExportCsvButton({ orders }: { orders: ClientOrderView[] }) {
  function handleExport() {
    const headers = ["Website", "Link Type", "Target URL", "Status", "Live URL", "Live Date", "Price", "Invoice Sent", "Payment Status"];
    const rows = orders.map((o) => [
      o.website,
      o.linkType,
      o.targetUrl,
      o.status,
      o.liveUrl ?? "",
      o.liveDate ?? "",
      String(o.sellPrice),
      o.invoiceSent ? "Yes" : "No",
      o.paymentStatus,
    ]);
    const csv = [headers, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "searchnodes-orders.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <OutlineButton onClick={handleExport} disabled={orders.length === 0}>
      Export CSV
    </OutlineButton>
  );
}
