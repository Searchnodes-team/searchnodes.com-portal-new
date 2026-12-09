import { notFound } from "next/navigation";
import { getClientRequestByToken } from "@/lib/client-requests";
import { Card, Pill } from "../../ui";
import RequestChat from "./chat";

const STATUS_TONE: Record<string, string> = {
  New: "text-white/60",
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
    <div className="mx-auto max-w-3xl px-6 py-12">
      <div className="mb-8 flex items-center justify-between">
        <a href="/advertiser" className="font-heading text-lg font-extrabold tracking-tight">
          Search<span className="sn-wordmark-accent">Nodes</span>
        </a>
        <Pill>Request received</Pill>
      </div>

      <h1 className="font-heading text-2xl font-extrabold">Thanks, {request.fullName.split(" ")[0]} 🎉</h1>
      <p className="mt-1 text-sm text-white/50">
        We&apos;ve got your request. Bookmark this page — it&apos;s your link to track status and message our
        team directly.
      </p>

      <Card className="mt-6 p-5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium uppercase tracking-wide text-white/40">Status</span>
          <span className={`text-sm font-semibold ${STATUS_TONE[request.status] ?? "text-white"}`}>
            {request.status}
          </span>
        </div>
        <div className="mt-2 flex items-center justify-between">
          <span className="text-xs font-medium uppercase tracking-wide text-white/40">Assigned to</span>
          <span className="text-sm text-white/80">{request.assignedTo ?? "Not yet assigned"}</span>
        </div>
      </Card>

      <Card className="mt-4 divide-y divide-white/10 p-0">
        {request.items.map((item) => (
          <div key={item.id} className="flex items-center justify-between gap-4 p-4">
            <div className="min-w-0">
              <div className="font-medium">{item.domain}</div>
              <div className="mt-0.5 truncate text-xs text-white/40">
                {item.niche} · DA {item.da} · DR {item.dr}
              </div>
            </div>
            <div className="shrink-0 font-heading font-bold text-gold-400">${item.price}</div>
          </div>
        ))}
        <div className="flex items-center justify-between p-4">
          <span className="text-sm font-semibold text-white/70">Total</span>
          <span className="font-heading text-xl font-extrabold text-gold-400">${total}</span>
        </div>
      </Card>

      <h2 className="font-heading mt-8 text-lg font-bold">Message your account team</h2>
      <p className="mt-1 text-sm text-white/50">
        Questions, changes to your requirements, or an article you want to attach — send it here.
      </p>
      <RequestChat token={token} messages={messages} />
    </div>
  );
}
