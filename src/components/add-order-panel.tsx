"use client";

import { useState, useTransition } from "react";
import { createOrderAction } from "@/lib/order-actions";

const LINK_TYPE_OPTIONS = [
  { value: "Guest post", label: "Guest post — new article" },
  { value: "Niche edit", label: "Niche edit — link insertion into an existing page" },
];

interface AddOrderPanelProps {
  /** Only passed (and shown) when an admin is creating on behalf of someone. */
  salesPeople?: string[];
  onClose: () => void;
  onCreated: (orderId: string) => void;
}

/**
 * Right-side panel for a sales person (or admin, on their behalf) to add a
 * new order directly in the portal. Order ID is generated server-side —
 * there's nothing to type for it here. The one field whose label and
 * purpose depend on the deal type:
 *  - Guest post: a link to the client's article, drafted in Google Docs.
 *  - Niche edit: the already-published page the link will be placed on
 *    (the insertion itself is done manually by the processor).
 * "Details" is a separate, always-present freeform box for pasting the
 * whole raw request as it came in, in case it says more than the
 * structured fields capture.
 */
export default function AddOrderPanel({ salesPeople, onClose, onCreated }: AddOrderPanelProps) {
  const [linkType, setLinkType] = useState(LINK_TYPE_OPTIONS[0].value);
  const [salesPerson, setSalesPerson] = useState(salesPeople?.[0] ?? "");
  const [client, setClient] = useState("");
  const [website, setWebsite] = useState("");
  const [targetUrl, setTargetUrl] = useState("");
  const [anchorText, setAnchorText] = useState("");
  const [articleDetails, setArticleDetails] = useState("");
  const [sellPrice, setSellPrice] = useState("");
  const [notes, setNotes] = useState("");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const isGuestPost = linkType === "Guest post";

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const price = Number(sellPrice);
    if (!client.trim() || !website.trim()) {
      setError("Client and website are required.");
      return;
    }
    if (!Number.isFinite(price) || price <= 0) {
      setError("Enter a valid sell price.");
      return;
    }
    startTransition(async () => {
      const res = await createOrderAction({
        client,
        website,
        linkType,
        targetUrl,
        anchorText,
        clientArticleDetails: articleDetails,
        salesNotes: notes,
        sellPrice: price,
        salesPerson: salesPeople ? salesPerson : undefined,
      });
      if (res.ok && res.orderId) {
        onCreated(res.orderId);
      } else {
        setError(res.error ?? "Could not create the order.");
      }
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-brand-ink/40 backdrop-blur-[2px]" onClick={onClose}>
      <form
        onSubmit={handleSubmit}
        className="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 bg-brand-ink px-6 py-5 text-white">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-lg font-semibold tracking-tight">New order</h2>
              <p className="mt-0.5 text-sm text-white/60">Order ID is generated automatically.</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-full p-1 text-white/60 transition hover:bg-white/10 hover:text-white"
              aria-label="Close"
            >
              ✕
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          <FormField label="Deal type">
            <select
              value={linkType}
              onChange={(e) => setLinkType(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-100"
            >
              {LINK_TYPE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </FormField>

          {salesPeople && (
            <FormField label="Sales person">
              <select
                value={salesPerson}
                onChange={(e) => setSalesPerson(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-100"
              >
                {salesPeople.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </FormField>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Client">
              <input
                value={client}
                onChange={(e) => setClient(e.target.value)}
                placeholder="Client name"
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-100"
              />
            </FormField>
            <FormField label="Website">
              <input
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="Publishing site"
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-100"
              />
            </FormField>
            <FormField label="Target URL">
              <input
                value={targetUrl}
                onChange={(e) => setTargetUrl(e.target.value)}
                placeholder="https://client-site.com/page"
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-100"
              />
            </FormField>
            <FormField label="Anchor text">
              <input
                value={anchorText}
                onChange={(e) => setAnchorText(e.target.value)}
                placeholder="Anchor text"
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-100"
              />
            </FormField>
          </div>

          <FormField
            label={isGuestPost ? "Client article (Google Doc link)" : "Source page (where the link will be placed)"}
          >
            <input
              value={articleDetails}
              onChange={(e) => setArticleDetails(e.target.value)}
              placeholder={
                isGuestPost
                  ? "https://docs.google.com/document/…"
                  : "https://vendor-site.com/existing-page"
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-100"
            />
            <p className="mt-1 text-xs text-slate-400">
              {isGuestPost
                ? "The client's drafted article, so the processor can write/place it as a new post."
                : "The already-published page the processor will manually add the link to."}
            </p>
          </FormField>

          <FormField label="Sell price">
            <div className="flex items-center gap-1.5">
              <span className="text-sm text-slate-500">$</span>
              <input
                type="number"
                value={sellPrice}
                onChange={(e) => setSellPrice(e.target.value)}
                placeholder="0"
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-100"
              />
            </div>
          </FormField>

          <FormField label="Details — paste the whole request here">
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Paste the full link-insertion / guest-post request as it came in from the client…"
              rows={5}
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-100"
            />
          </FormField>

          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
              {error}
            </div>
          )}
        </div>

        <div className="shrink-0 border-t border-slate-100 px-6 py-4">
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full px-4 py-1.5 text-sm text-slate-500 hover:text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={pending}
              className="rounded-full bg-brand-600 px-4 py-1.5 text-sm font-medium text-white transition hover:bg-brand-700 disabled:opacity-60"
            >
              {pending ? "Creating…" : "Create order"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

function FormField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-1 text-xs font-medium uppercase tracking-wide text-slate-400">{label}</div>
      {children}
    </div>
  );
}
