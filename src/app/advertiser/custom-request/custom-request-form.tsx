"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClientRequestAction } from "@/lib/client-requests";
import { Card, Field, PrimaryButton, inputClass } from "../ui";

const BUDGET_TIERS = [
  "DR 40+ · $150–$400 per link",
  "DR 50+ · $400–$800 per link",
  "DR 60+ premium · $800+ per link",
];

export default function CustomRequestForm() {
  const router = useRouter();
  const [targetUrl, setTargetUrl] = useState("");
  const [tierBudget, setTierBudget] = useState(BUDGET_TIERS[0]);
  const [keywords, setKeywords] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!targetUrl.trim() || !fullName.trim() || !email.trim()) {
      setError("Target URL, name, and email are required.");
      return;
    }
    setSubmitting(true);
    setError(null);
    const res = await createClientRequestAction({
      fullName,
      email,
      company,
      country: "",
      notes: `Custom shortlist request · Budget tier: ${tierBudget}${keywords.trim() ? ` · Keywords/anchors: ${keywords.trim()}` : ""}`,
      items: [
        {
          domain: "Custom shortlist request",
          niche: "Custom",
          da: 0,
          dr: 0,
          price: 0,
          targetUrl,
          anchorText: keywords,
        },
      ],
    });
    setSubmitting(false);
    if (res.ok && res.token) {
      router.push(`/advertiser/request/${res.token}`);
    } else {
      setError(res.error ?? "Could not submit your request.");
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Card className="space-y-4 p-5">
        <Field label="Target page / domain URL" required>
          <input
            value={targetUrl}
            onChange={(e) => setTargetUrl(e.target.value)}
            placeholder="https://yoursite.com/page"
            required
            className={inputClass}
          />
        </Field>
        <Field label="Budget tier">
          <select
            value={tierBudget}
            onChange={(e) => setTierBudget(e.target.value)}
            className="w-full rounded-lg border border-adv-border bg-adv-surface-1 px-3.5 py-2.5 text-sm text-adv-fg focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/20 [&>option]:bg-adv-card"
          >
            {BUDGET_TIERS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Keywords or anchor-text preferences">
          <textarea
            value={keywords}
            onChange={(e) => setKeywords(e.target.value)}
            rows={3}
            placeholder="e.g. project management software, brand name, a few target keywords..."
            className={inputClass}
          />
        </Field>
      </Card>

      <Card className="space-y-4 p-5">
        <h2 className="font-heading text-sm font-bold uppercase tracking-wide text-adv-fg-muted">
          Your Contact Details
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Full name" required>
            <input value={fullName} onChange={(e) => setFullName(e.target.value)} required className={inputClass} />
          </Field>
          <Field label="Work email" required>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className={inputClass}
            />
          </Field>
        </div>
        <Field label="Company">
          <input value={company} onChange={(e) => setCompany(e.target.value)} className={inputClass} />
        </Field>
      </Card>

      {error && (
        <div className="rounded-lg border border-rose-400/30 bg-rose-400/10 px-4 py-2.5 text-sm text-rose-300">
          {error}
        </div>
      )}

      <PrimaryButton type="submit" disabled={submitting} className="w-full">
        {submitting ? "Submitting…" : "Request Shortlist"}
      </PrimaryButton>
    </form>
  );
}
