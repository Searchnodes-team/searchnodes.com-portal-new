import { NextRequest, NextResponse } from "next/server";
import { getOrders } from "@/lib/sheets";
import { upsertOrderOverride } from "@/lib/order-overrides";
import type { Order } from "@/lib/types";

/**
 * Automated link checker. Runs every 3 days via the Vercel Cron job declared
 * in vercel.json (see the "schedule" there). For every order that's currently
 * Live and hasn't been checked in the last 3 days, fetches the live URL and
 * looks for a link to the order's target URL on the page:
 *   - page unreachable / non-2xx response -> "PAGE DOWN"
 *   - page loads but the target link isn't found anywhere on it -> "REMOVED"
 *   - the target link is found -> "OK"
 * Results are saved as overrides (never touches the Sheet), the same path a
 * processor's own manual correction goes through, so a bad automated read
 * (a script mistake — the page didn't finish loading, a redirect wasn't
 * followed, etc.) is a one-click fix for a processor: flip the Link status
 * field back to OK in the portal and it's done.
 *
 * Vercel sends an `Authorization: Bearer <CRON_SECRET>` header on its own
 * invocations when CRON_SECRET is set in the project's environment
 * variables — set that in Vercel so nobody else can trigger this for free.
 * Without CRON_SECRET configured, the route runs unauthenticated (fine for
 * local/manual testing, but set the secret before relying on this in prod).
 */
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const CHECK_INTERVAL_DAYS = 3;
const BATCH_SIZE = 5;

function daysSince(dateStr: string | null): number {
  if (!dateStr) return Infinity;
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return Infinity;
  return Math.floor((Date.now() - d.getTime()) / (1000 * 60 * 60 * 24));
}

async function checkOne(order: Order): Promise<{ status: string; note: string }> {
  if (!order.liveUrl) {
    return { status: "PAGE DOWN", note: "Auto-check: no live URL on file." };
  }

  let res: Response;
  try {
    res = await fetch(order.liveUrl, {
      redirect: "follow",
      signal: AbortSignal.timeout(20000),
      headers: { "User-Agent": "SearchNodesLinkChecker/1.0 (+https://searchnodes.com)" },
    });
  } catch (e) {
    const reason = e instanceof Error ? e.message : "network error";
    return { status: "PAGE DOWN", note: `Auto-check: couldn't reach the page (${reason}).` };
  }

  if (!res.ok) {
    return { status: "PAGE DOWN", note: `Auto-check: page returned HTTP ${res.status}.` };
  }

  const html = await res.text();
  const target = order.targetUrl?.trim();
  if (!target) {
    return { status: "OK", note: "Auto-check: page is reachable (no target URL on file to verify the link against)." };
  }

  const bareTarget = target.replace(/^https?:\/\//, "").replace(/\/$/, "");
  const found = html.includes(target) || html.includes(bareTarget);
  return found
    ? { status: "OK", note: "Auto-check: link to the target URL was found on the page." }
    : { status: "REMOVED", note: "Auto-check: page loads, but no link to the target URL was found on it." };
}

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const auth = req.headers.get("authorization");
    if (auth !== `Bearer ${secret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const orders = await getOrders();
  const due = orders.filter(
    (o) => o.processingStatus === "Live" && daysSince(o.lastLinkCheck) >= CHECK_INTERVAL_DAYS
  );

  const results: Array<{ orderId: string; status: string }> = [];

  for (let i = 0; i < due.length; i += BATCH_SIZE) {
    const batch = due.slice(i, i + BATCH_SIZE);
    const batchResults = await Promise.all(
      batch.map(async (o) => {
        const { status, note } = await checkOne(o);
        try {
          await upsertOrderOverride({
            orderId: o.orderId,
            linkStatus: status,
            linkCheckNote: note,
            lastLinkCheck: new Date().toISOString().slice(0, 10),
            updatedBy: "Automated link checker",
          });
        } catch {
          // DB unreachable — skip saving this one rather than fail the whole batch.
        }
        return { orderId: o.orderId, status };
      })
    );
    results.push(...batchResults);
  }

  return NextResponse.json({ due: due.length, checked: results.length, results });
}
