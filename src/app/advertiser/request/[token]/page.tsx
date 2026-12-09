import { notFound } from "next/navigation";
import { getClientRequestByToken } from "@/lib/client-requests";
import AdvertiserShell from "../../shell";
import { AccountManagerCard, Card, GoldButton, OutlineButton, WelcomeBanner } from "../../ui";
import RequestChat from "./chat";

const STATUS_TONE: Record<string, string> = {
  New: "text-adv-fg-muted",
  Assigned: "text-brand-300",
  "In talks": "text-gold-400",
  Won: "text-emerald-400",
  Lost: "text-rose-400",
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
            <div>
              <h2 className="font-heading mb-3 text-sm font-bold uppercase tracking-wide text-adv-fg-muted">
                Your Request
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
