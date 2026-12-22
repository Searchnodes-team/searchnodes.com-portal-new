import { notFound } from "next/navigation";
import { getClientRequestByToken } from "@/lib/client-requests";
import { getClientOrderViews, type ClientOrderView } from "@/lib/client-orders";
import AdvertiserShell from "../../shell";
import { AccountManagerCard, Card, GoldButton, OutlineButton, STATUS_TONE, WelcomeBanner } from "../../ui";
import RequestChat from "./chat";
import ExportCsvButton from "./export-csv-button";

const ORDER_STATUS_TONE: Record<ClientOrderView["status"], string> = {
  Queued: "text-adv-fg-muted",
  "In Progress": "text-gold-400",
  Live: "text-emerald-400",
  "Not Placed": "text-rose-400",
};

export default async function RequestTrackingPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const data = await getClientRequestByToken(token);
  if (!data) notFound();
  const { request, messages } = data;
  const total = request.items.reduce((sum, i) => sum + i.price, 0);
  const orders = request.sheetClientName ? await getClientOrderViews(request.sheetClientName) : [];

  return (
    <AdvertiserShell clientName={request.fullName} clientSubtitle={request.company || "SearchNodes Client"} activeRequestToken={token}>
      <div className="space-y-6">
        <WelcomeBanner
          title={`Welcome back, ${request.fullName.split(" ")[0]}`}
          subtitle="Here's where your request stands today."
          stats={[
            { value: request.status, label: "Status" },
            { value: request.assignedTo ?? "Unassigned", label: "Assigned to" },
            { value: `${request.items.length}`, label: "Sites requested" },
            { value: `$${total}`, label: "Total value" },
          ]}
          primary={<GoldButton href="/advertiser/order">+ Place New Order</GoldButton>}
          secondary={<OutlineButton href="#chat">Message Team</OutlineButton>}
        />

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_18rem]">
          <div className="space-y-6">
            <div id="orders" className="scroll-mt-6">
              <h2 className="font-heading mb-3 text-sm font-bold uppercase tracking-wide text-adv-fg-muted">
                My Orders
              </h2>
              <Card className="divide-y divide-adv-border p-0">
                {request.items.map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-4 p-4">
                    <div className="min-w-0">
                      <div className="font-medium">{item.domain}</div>
                      <div className="mt-0.5 truncate text-xs text-adv-fg-faint">
                        {item.niche} · DA {item.da} · DR {item.dr}
                        {item.targetUrl ? ` · → ${item.targetUrl}` : ""}
                      </div>
                    </div>
                    <div
                      className={`shrink-0 text-xs font-semibold ${STATUS_TONE[request.status] ?? "text-adv-fg-muted"}`}
                    >
                      {request.status}
                    </div>
                    <div className="shrink-0 font-heading font-bold text-gold-400">${item.price}</div>
                  </div>
                ))}
                <div className="flex items-center justify-between p-4">
                  <span className="text-sm font-semibold text-adv-fg-muted">Total</span>
                  <span className="font-heading text-xl font-extrabold text-gold-400">${total}</span>
                </div>
              </Card>
            </div>

            <div id="live-links" className="scroll-mt-6">
              <h2 className="font-heading mb-3 text-sm font-bold uppercase tracking-wide text-adv-fg-muted">
                Live Links
              </h2>
              {!request.sheetClientName || orders.length === 0 ? (
                <Card className="p-4 text-sm text-adv-fg-muted">
                  {request.sheetClientName
                    ? "No placed orders yet — once one's underway, it'll show up here with live status."
                    : "Nothing live yet. Once your order is placed and underway, you'll see real-time status and links here."}
                </Card>
              ) : (
                <Card className="divide-y divide-adv-border p-0">
                  {orders.map((o) => (
                    <div key={o.orderId} className="p-4">
                      <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0">
                          <div className="font-medium">{o.website || o.orderId}</div>
                          <div className="mt-0.5 truncate text-xs text-adv-fg-faint">
                            {o.linkType}
                            {o.targetUrl ? ` · → ${o.targetUrl}` : ""}
                          </div>
                          {o.liveUrl && (
                            <a
                              href={o.liveUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="mt-1 inline-block truncate text-xs text-gold-400 hover:text-gold-300"
                            >
                              {o.liveUrl}
                            </a>
                          )}
                        </div>
                        <div className="shrink-0 text-right">
                          <div className={`text-xs font-semibold ${ORDER_STATUS_TONE[o.status]}`}>{o.status}</div>
                          <div className="font-heading mt-1 font-bold text-gold-400">${o.sellPrice}</div>
                        </div>
                      </div>
                      {o.liveDate && <div className="mt-2 text-xs text-adv-fg-faint">Live since {o.liveDate}</div>}
                    </div>
                  ))}
                </Card>
              )}
            </div>

            <div id="billing" className="scroll-mt-6">
              <h2 className="font-heading mb-3 text-sm font-bold uppercase tracking-wide text-adv-fg-muted">
                Billing
              </h2>
              {!request.sheetClientName || orders.length === 0 ? (
                <Card className="p-4 text-sm text-adv-fg-muted">
                  {request.sheetClientName
                    ? "No invoices yet — they'll appear here once an order is placed."
                    : "No invoices yet. These show up once your first order is placed."}
                </Card>
              ) : (
                <Card className="divide-y divide-adv-border p-0">
                  {orders.map((o) => (
                    <div key={o.orderId} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 p-4 text-sm">
                      <span className="font-medium">{o.website || o.orderId}</span>
                      <span className="font-heading font-bold text-gold-400">${o.sellPrice}</span>
                      <span className="text-xs text-adv-fg-faint">Invoice: {o.invoiceSent ? "Sent" : "Not sent yet"}</span>
                      <span className="text-xs text-adv-fg-faint">Payment: {o.paymentStatus}</span>
                      {o.clientPaidDate && <span className="text-xs text-adv-fg-faint">Paid {o.clientPaidDate}</span>}
                    </div>
                  ))}
                </Card>
              )}
            </div>

            <div id="reports" className="scroll-mt-6">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-heading text-sm font-bold uppercase tracking-wide text-adv-fg-muted">
                  Reports
                </h2>
                <ExportCsvButton orders={orders} />
              </div>
              <Card className="p-4 text-sm text-adv-fg-muted">
                {orders.length > 0
                  ? `Export a CSV of your ${orders.length} order${orders.length === 1 ? "" : "s"} — website, status, live link, and billing, all in one file.`
                  : "Once you have real orders, you can export them here as a CSV."}
              </Card>
            </div>

            <div id="chat" className="scroll-mt-6">
              <h2 className="font-heading mb-1 text-sm font-bold uppercase tracking-wide text-adv-fg-muted">
                Message Your Account Team
              </h2>
              <p className="mb-3 text-xs text-adv-fg-faint">
                Questions, changes to your requirements, or an article you want to attach — send it here.
              </p>
              <RequestChat token={token} messages={messages} />
            </div>
          </div>

          <div className="space-y-4">
            <AccountManagerCard name={request.assignedTo} />
            <Card className="p-4 text-sm">
              <div className="text-xs font-medium uppercase tracking-wide text-adv-fg-faint">Request Details</div>
              <dl className="mt-3 space-y-2 text-xs">
                <div className="flex justify-between gap-2">
                  <dt className="text-adv-fg-faint">Email</dt>
                  <dd className="truncate text-right text-adv-fg-muted">{request.email}</dd>
                </div>
                {request.company && (
                  <div className="flex justify-between gap-2">
                    <dt className="text-adv-fg-faint">Company</dt>
                    <dd className="truncate text-right text-adv-fg-muted">{request.company}</dd>
                  </div>
                )}
                {request.country && (
                  <div className="flex justify-between gap-2">
                    <dt className="text-adv-fg-faint">Country</dt>
                    <dd className="text-adv-fg-muted">{request.country}</dd>
                  </div>
                )}
              </dl>
              {request.notes && (
                <p className="mt-3 border-t border-adv-border pt-3 text-xs text-adv-fg-muted">{request.notes}</p>
              )}
            </Card>
          </div>
        </div>
      </div>
    </AdvertiserShell>
  );
}
