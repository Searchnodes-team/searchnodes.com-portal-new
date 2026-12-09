"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { CatalogSite } from "@/lib/catalog";
import { createClientRequestAction } from "@/lib/client-requests";
import { Card, Field, GoldButton, OutlineButton, Pill, inputClass } from "../ui";

interface OrderFlowProps {
  sites: CatalogSite[];
  niches: string[];
  countries: string[];
}

type Step = 1 | 2 | 3;

interface SiteDetails {
  targetUrl: string;
  anchorText: string;
}

const selectClass =
  "rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm text-white focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/20 [&>option]:bg-brand-ink";

export default function OrderFlow({ sites, niches, countries }: OrderFlowProps) {
  const router = useRouter();
  const [step, setStep] = useState<Step>(1);

  // Step 1: browse & filter
  const [niche, setNiche] = useState("All");
  const [country, setCountry] = useState("All");
  const [minDr, setMinDr] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Map<string, CatalogSite>>(new Map());

  // Step 2: per-site requirements + contact info
  const [details, setDetails] = useState<Record<string, SiteDetails>>({});
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [reqCountry, setReqCountry] = useState("");
  const [notes, setNotes] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return sites.filter((s) => {
      if (niche !== "All" && s.niche !== niche) return false;
      if (country !== "All" && s.country !== country) return false;
      if (minDr && s.dr < Number(minDr)) return false;
      if (maxPrice && s.price > Number(maxPrice)) return false;
      if (search && !s.domain.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });
  }, [sites, niche, country, minDr, maxPrice, search]);

  const selectedList = Array.from(selected.values());
  const total = selectedList.reduce((sum, s) => sum + s.price, 0);

  function toggleSite(site: CatalogSite) {
    setSelected((prev) => {
      const next = new Map(prev);
      if (next.has(site.domain)) next.delete(site.domain);
      else next.set(site.domain, site);
      return next;
    });
  }

  function updateDetail(domain: string, patch: Partial<SiteDetails>) {
    setDetails((prev) => ({ ...prev, [domain]: { ...prev[domain], ...patch } }));
  }

  function goToStep2() {
    if (selectedList.length === 0) return;
    setStep(2);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function goToReview() {
    if (!fullName.trim() || !email.trim()) {
      setError("Please enter your name and email.");
      return;
    }
    setError(null);
    setStep(3);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleSubmit() {
    setSubmitting(true);
    setError(null);
    const res = await createClientRequestAction({
      fullName,
      email,
      company,
      country: reqCountry,
      notes,
      items: selectedList.map((s) => ({
        domain: s.domain,
        niche: s.niche,
        da: s.da,
        dr: s.dr,
        price: s.price,
        targetUrl: details[s.domain]?.targetUrl ?? "",
        anchorText: details[s.domain]?.anchorText ?? "",
      })),
    });
    setSubmitting(false);
    if (res.ok && res.token) {
      router.push(`/advertiser/request/${res.token}`);
    } else {
      setError(res.error ?? "Could not submit your request.");
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-6 py-12">
      <div className="mb-8 flex items-center justify-between">
        <a href="/advertiser" className="font-heading text-lg font-extrabold tracking-tight">
          Search<span className="sn-wordmark-accent">Nodes</span>
        </a>
        <Pill>Step {step} of 3</Pill>
      </div>

      <Steps current={step} />

      {step === 1 && (
        <div className="mt-8">
          <h1 className="font-heading text-2xl font-extrabold">Browse Our Inventory</h1>
          <p className="mt-1 text-sm text-white/50">
            {sites.length} verified publisher sites. Select the ones that fit your niche and budget.
          </p>

          <Card className="mt-6 flex flex-wrap items-center gap-3 p-4">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search domain…"
              className={`${inputClass} w-52`}
            />
            <select value={niche} onChange={(e) => setNiche(e.target.value)} className={selectClass}>
              <option value="All">All niches</option>
              {niches.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
            <select value={country} onChange={(e) => setCountry(e.target.value)} className={selectClass}>
              <option value="All">All countries</option>
              {countries.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select value={minDr} onChange={(e) => setMinDr(e.target.value)} className={selectClass}>
              <option value="">Min DR</option>
              <option value="30">DR 30+</option>
              <option value="40">DR 40+</option>
              <option value="50">DR 50+</option>
              <option value="60">DR 60+</option>
            </select>
            <select value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} className={selectClass}>
              <option value="">Max price</option>
              <option value="150">Under $150</option>
              <option value="250">Under $250</option>
              <option value="350">Under $350</option>
            </select>
            <span className="ml-auto text-xs text-white/40">{filtered.length} sites match</span>
          </Card>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {filtered.map((site) => {
              const isSelected = selected.has(site.domain);
              return (
                <Card
                  key={site.id}
                  className={`p-4 transition ${isSelected ? "border-brand-400/70 ring-2 ring-brand-500/30" : ""}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="truncate font-medium text-white">{site.domain}</div>
                      <div className="mt-0.5 text-xs text-white/40">
                        {site.niche} · {site.country}
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="font-heading text-lg font-bold text-gold-400">${site.price}</div>
                      <div className="text-[10px] text-white/40">{site.turnaroundDays}d turnaround</div>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center gap-4 text-xs text-white/60">
                    <span>
                      DA <span className="font-semibold text-white">{site.da}</span>
                    </span>
                    <span>
                      DR <span className="font-semibold text-white">{site.dr}</span>
                    </span>
                    <span>
                      Traffic <span className="font-semibold text-white">{site.traffic.toLocaleString()}</span>
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleSite(site)}
                    className={`mt-3 w-full rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      isSelected
                        ? "bg-brand-500/20 text-brand-300 hover:bg-brand-500/30"
                        : "bg-white/10 text-white hover:bg-white/20"
                    }`}
                  >
                    {isSelected ? "✓ Selected" : "+ Select Site"}
                  </button>
                </Card>
              );
            })}
            {filtered.length === 0 && (
              <div className="col-span-2 rounded-xl border border-dashed border-white/15 py-10 text-center text-sm text-white/40">
                No sites match these filters — try widening your search.
              </div>
            )}
          </div>

          {selectedList.length > 0 && (
            <div className="sticky bottom-4 mt-6">
              <Card className="flex items-center justify-between gap-4 border-gold-400/30 bg-brand-ink/95 p-4 shadow-2xl backdrop-blur">
                <div className="text-sm">
                  <span className="font-semibold text-white">{selectedList.length}</span> site
                  {selectedList.length === 1 ? "" : "s"} selected ·{" "}
                  <span className="font-semibold text-gold-400">${total}</span> total
                </div>
                <GoldButton onClick={goToStep2}>Continue →</GoldButton>
              </Card>
            </div>
          )}
        </div>
      )}

      {step === 2 && (
        <div className="mt-8">
          <h1 className="font-heading text-2xl font-extrabold">Tell Us Your Requirements</h1>
          <p className="mt-1 text-sm text-white/50">
            Add the target URL and anchor text for each site, then your contact details.
          </p>

          <div className="mt-6 space-y-3">
            {selectedList.map((site) => (
              <Card key={site.id} className="p-4">
                <div className="mb-3 flex items-center justify-between">
                  <span className="font-medium">{site.domain}</span>
                  <span className="text-xs text-white/40">
                    DA {site.da} · DR {site.dr} · ${site.price}
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field label="Target URL" required>
                    <input
                      value={details[site.domain]?.targetUrl ?? ""}
                      onChange={(e) => updateDetail(site.domain, { targetUrl: e.target.value })}
                      placeholder="https://yoursite.com/page"
                      className={inputClass}
                    />
                  </Field>
                  <Field label="Anchor Text" required>
                    <input
                      value={details[site.domain]?.anchorText ?? ""}
                      onChange={(e) => updateDetail(site.domain, { anchorText: e.target.value })}
                      placeholder="e.g. best project management software"
                      className={inputClass}
                    />
                  </Field>
                </div>
              </Card>
            ))}
          </div>

          <Card className="mt-6 space-y-4 p-5">
            <h2 className="font-heading text-sm font-bold uppercase tracking-wide text-white/70">
              Your Contact Details
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Full Name" required>
                <input value={fullName} onChange={(e) => setFullName(e.target.value)} className={inputClass} />
              </Field>
              <Field label="Work Email" required>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={inputClass}
                />
              </Field>
              <Field label="Company">
                <input value={company} onChange={(e) => setCompany(e.target.value)} className={inputClass} />
              </Field>
              <Field label="Country">
                <input value={reqCountry} onChange={(e) => setReqCountry(e.target.value)} className={inputClass} />
              </Field>
            </div>
            <Field label="Additional notes">
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={4}
                placeholder="Anything else we should know — budget, timeline, article you already have, etc."
                className={inputClass}
              />
            </Field>
          </Card>

          {error && (
            <div className="mt-4 rounded-lg border border-rose-400/30 bg-rose-400/10 px-4 py-2.5 text-sm text-rose-300">
              {error}
            </div>
          )}

          <div className="mt-6 flex items-center justify-between">
            <OutlineButton onClick={() => setStep(1)}>← Back to Inventory</OutlineButton>
            <GoldButton onClick={goToReview}>Review Order →</GoldButton>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="mt-8">
          <h1 className="font-heading text-2xl font-extrabold">Review Your Request</h1>
          <p className="mt-1 text-sm text-white/50">Check everything below, then submit.</p>

          <Card className="mt-6 divide-y divide-white/10 p-0">
            {selectedList.map((site) => (
              <div key={site.id} className="flex items-center justify-between gap-4 p-4">
                <div className="min-w-0">
                  <div className="font-medium">{site.domain}</div>
                  <div className="mt-0.5 truncate text-xs text-white/40">
                    → {details[site.domain]?.targetUrl || "no target URL set"} · anchor: &quot;
                    {details[site.domain]?.anchorText || "none"}&quot;
                  </div>
                </div>
                <div className="shrink-0 font-heading font-bold text-gold-400">${site.price}</div>
              </div>
            ))}
            <div className="flex items-center justify-between p-4">
              <span className="text-sm font-semibold text-white/70">Total</span>
              <span className="font-heading text-xl font-extrabold text-gold-400">${total}</span>
            </div>
          </Card>

          <Card className="mt-4 p-4 text-sm text-white/70">
            <div>
              <span className="text-white/40">Name:</span> {fullName}
            </div>
            <div>
              <span className="text-white/40">Email:</span> {email}
            </div>
            {company && (
              <div>
                <span className="text-white/40">Company:</span> {company}
              </div>
            )}
            {notes && (
              <div className="mt-2">
                <span className="text-white/40">Notes:</span> {notes}
              </div>
            )}
          </Card>

          {error && (
            <div className="mt-4 rounded-lg border border-rose-400/30 bg-rose-400/10 px-4 py-2.5 text-sm text-rose-300">
              {error}
            </div>
          )}

          <div className="mt-6 flex items-center justify-between">
            <OutlineButton onClick={() => setStep(2)}>← Back</OutlineButton>
            <GoldButton onClick={handleSubmit} disabled={submitting}>
              {submitting ? "Submitting…" : "Submit Request"}
            </GoldButton>
          </div>
        </div>
      )}
    </div>
  );
}

function Steps({ current }: { current: Step }) {
  const labels = ["Browse", "Requirements", "Review"];
  return (
    <div className="flex items-center gap-3">
      {labels.map((label, i) => {
        const n = (i + 1) as Step;
        const active = n === current;
        const done = n < current;
        return (
          <div key={label} className="flex items-center gap-3">
            <div
              className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${
                active
                  ? "bg-gold-500 text-white"
                  : done
                    ? "bg-brand-500/30 text-brand-300"
                    : "bg-white/10 text-white/40"
              }`}
            >
              {done ? "✓" : n}
            </div>
            <span className={`text-sm ${active ? "text-white" : "text-white/40"}`}>{label}</span>
            {i < labels.length - 1 && <span className="h-px w-8 bg-white/10" />}
          </div>
        );
      })}
    </div>
  );
}
