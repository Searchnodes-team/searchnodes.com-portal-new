"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { CatalogSite } from "@/lib/catalog";
import { createClientRequestAction } from "@/lib/client-requests";
import { Card, Field, PrimaryButton, OutlineButton, Pill, inputClass } from "../ui";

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
  "rounded-lg border border-adv-border bg-adv-surface-1 px-3 py-2 text-sm text-adv-fg focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/20 [&>option]:bg-adv-card";

export default function OrderFlow({ sites, niches, countries }: OrderFlowProps) {
  const router = useRouter();
  const [step, setStep] = useState<Step>(1);

  // Step 1: browse & filter
  const [niche, setNiche] = useState("All");
  const [country, setCountry] = useState("All");
  const [minDr, setMinDr] = useState(30);
  const [maxPrice, setMaxPrice] = useState("");
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<"dr" | "traffic" | "price">("dr");
  const [sortAsc, setSortAsc] = useState(false);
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
    return sites
      .filter((s) => {
        if (niche !== "All" && s.niche !== niche) return false;
        if (country !== "All" && s.country !== country) return false;
        if (s.dr < minDr) return false;
        if (maxPrice && s.price > Number(maxPrice)) return false;
        if (search && !s.domain.toLowerCase().includes(search.toLowerCase())) return false;
        return true;
      })
      .sort((a, b) => {
        const valA = sortBy === "dr" ? a.dr : sortBy === "traffic" ? a.traffic : a.price;
        const valB = sortBy === "dr" ? b.dr : sortBy === "traffic" ? b.traffic : b.price;
        return sortAsc ? valA - valB : valB - valA;
      });
  }, [sites, niche, country, minDr, maxPrice, search, sortBy, sortAsc]);

  function toggleSort(col: "dr" | "traffic" | "price") {
    if (sortBy === col) {
      setSortAsc((prev) => !prev);
    } else {
      setSortBy(col);
      setSortAsc(false);
    }
  }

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
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="font-heading text-xl font-extrabold">Place a New Order</h1>
        <Pill>Step {step} of 3</Pill>
      </div>

      <Steps current={step} />

      {step === 1 && (
        <div className="mt-8">
          <h1 className="font-heading text-2xl font-extrabold">Browse Our Inventory</h1>
          <p className="mt-1 text-sm text-adv-fg-muted">
            {sites.length} verified publisher sites. Select the ones that fit your niche and budget.
          </p>

          <Card className="mt-6 space-y-3 p-4">
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by niche">
              {["All", ...niches].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setNiche(n)}
                  className={`whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium transition ${
                    niche === n
                      ? "bg-brand-500/25 text-brand-200"
                      : "border border-adv-border bg-adv-surface-1 text-adv-fg-muted hover:text-adv-fg"
                  }`}
                >
                  {n === "All" ? "All Niches" : n}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-4 border-t border-adv-border pt-3">
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search domain…"
                className={`${inputClass} w-48`}
              />
              <select value={country} onChange={(e) => setCountry(e.target.value)} className={selectClass}>
                <option value="All">All countries</option>
                {countries.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <div className="flex items-center gap-2">
                <label htmlFor="min-dr-range" className="whitespace-nowrap text-xs text-adv-fg-muted">
                  Min DR: <span className="font-mono tabular-nums text-adv-fg">{minDr}</span>
                </label>
                <input
                  id="min-dr-range"
                  type="range"
                  min={0}
                  max={75}
                  step={5}
                  value={minDr}
                  onChange={(e) => setMinDr(Number(e.target.value))}
                  className="w-28 accent-brand-500"
                />
              </div>
              <select value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} className={selectClass}>
                <option value="">Max price</option>
                <option value="150">Under $150</option>
                <option value="250">Under $250</option>
                <option value="350">Under $350</option>
              </select>
              <span className="ml-auto text-xs text-adv-fg-faint">{filtered.length} sites match</span>
            </div>
          </Card>

          <div className="mt-4 overflow-x-auto rounded-xl border border-adv-border">
            {filtered.length === 0 ? (
              <div className="p-10 text-center text-sm text-adv-fg-faint">
                No sites match these filters — try widening your search.
              </div>
            ) : (
              <table className="w-full border-collapse text-left text-sm">
                <thead className="bg-adv-surface-1 text-xs uppercase tracking-wide text-adv-fg-faint">
                  <tr>
                    <th className="px-4 py-3">Publisher &amp; Niche</th>
                    <th className="px-4 py-3">Region</th>
                    <SortableHeader label="DR" col="dr" sortBy={sortBy} sortAsc={sortAsc} onSort={toggleSort} />
                    <SortableHeader
                      label="Traffic"
                      col="traffic"
                      sortBy={sortBy}
                      sortAsc={sortAsc}
                      onSort={toggleSort}
                    />
                    <SortableHeader label="Price" col="price" sortBy={sortBy} sortAsc={sortAsc} onSort={toggleSort} />
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-adv-border">
                  {filtered.map((site) => {
                    const isSelected = selected.has(site.domain);
                    return (
                      <tr key={site.id} className={isSelected ? "bg-brand-500/10" : "hover:bg-adv-surface-1"}>
                        <td className="px-4 py-3">
                          <div className="font-medium text-adv-fg">{site.domain}</div>
                          <div className="text-xs text-adv-fg-faint">
                            {site.niche} · DA {site.da} · {site.turnaroundDays}d turnaround
                          </div>
                        </td>
                        <td className="px-4 py-3 text-adv-fg-muted">{site.country}</td>
                        <td className="px-4 py-3 font-mono tabular-nums text-adv-fg">{site.dr}</td>
                        <td className="px-4 py-3 font-mono tabular-nums text-adv-fg-muted">
                          {site.traffic.toLocaleString()}
                        </td>
                        <td className="px-4 py-3 font-mono tabular-nums text-adv-fg">${site.price}</td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => toggleSite(site)}
                            className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                              isSelected
                                ? "bg-emerald-500/20 text-emerald-300"
                                : "bg-brand-500/20 text-brand-200 hover:bg-brand-500/30"
                            }`}
                          >
                            {isSelected ? "✓ Added" : "+ Add to Order"}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          {selectedList.length > 0 && (
            <div className="sticky bottom-4 mt-6">
              <Card className="flex items-center justify-between gap-4 border-brand-400/30 bg-adv-card/95 p-4 shadow-2xl backdrop-blur">
                <div className="text-sm">
                  <span className="font-semibold text-adv-fg">{selectedList.length}</span> site
                  {selectedList.length === 1 ? "" : "s"} selected ·{" "}
                  <span className="font-semibold text-adv-fg">${total}</span> total
                </div>
                <PrimaryButton onClick={goToStep2}>Continue →</PrimaryButton>
              </Card>
            </div>
          )}
        </div>
      )}

      {step === 2 && (
        <div className="mt-8">
          <h1 className="font-heading text-2xl font-extrabold">Tell Us Your Requirements</h1>
          <p className="mt-1 text-sm text-adv-fg-muted">
            Add the target URL and anchor text for each site, then your contact details.
          </p>

          <div className="mt-6 space-y-3">
            {selectedList.map((site) => (
              <Card key={site.id} className="p-4">
                <div className="mb-3 flex items-center justify-between">
                  <span className="font-medium">{site.domain}</span>
                  <span className="text-xs text-adv-fg-faint">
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
            <h2 className="font-heading text-sm font-bold uppercase tracking-wide text-adv-fg-muted">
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
            <PrimaryButton onClick={goToReview}>Review Order →</PrimaryButton>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="mt-8">
          <h1 className="font-heading text-2xl font-extrabold">Review Your Request</h1>
          <p className="mt-1 text-sm text-adv-fg-muted">Check everything below, then submit.</p>

          <Card className="mt-6 divide-y divide-adv-border p-0">
            {selectedList.map((site) => (
              <div key={site.id} className="flex items-center justify-between gap-4 p-4">
                <div className="min-w-0">
                  <div className="font-medium">{site.domain}</div>
                  <div className="mt-0.5 truncate text-xs text-adv-fg-faint">
                    → {details[site.domain]?.targetUrl || "no target URL set"} · anchor: &quot;
                    {details[site.domain]?.anchorText || "none"}&quot;
                  </div>
                </div>
                <div className="shrink-0 font-heading font-bold text-adv-fg">${site.price}</div>
              </div>
            ))}
            <div className="flex items-center justify-between p-4">
              <span className="text-sm font-semibold text-adv-fg-muted">Total</span>
              <span className="font-heading text-xl font-extrabold text-adv-fg">${total}</span>
            </div>
          </Card>

          <Card className="mt-4 p-4 text-sm text-adv-fg-muted">
            <div>
              <span className="text-adv-fg-faint">Name:</span> {fullName}
            </div>
            <div>
              <span className="text-adv-fg-faint">Email:</span> {email}
            </div>
            {company && (
              <div>
                <span className="text-adv-fg-faint">Company:</span> {company}
              </div>
            )}
            {notes && (
              <div className="mt-2">
                <span className="text-adv-fg-faint">Notes:</span> {notes}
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
            <PrimaryButton onClick={handleSubmit} disabled={submitting}>
              {submitting ? "Submitting…" : "Submit Request"}
            </PrimaryButton>
          </div>
        </div>
      )}
    </div>
  );
}

function SortableHeader({
  label,
  col,
  sortBy,
  sortAsc,
  onSort,
}: {
  label: string;
  col: "dr" | "traffic" | "price";
  sortBy: "dr" | "traffic" | "price";
  sortAsc: boolean;
  onSort: (col: "dr" | "traffic" | "price") => void;
}) {
  const active = sortBy === col;
  return (
    <th className="px-4 py-3">
      <button
        type="button"
        onClick={() => onSort(col)}
        className={`inline-flex items-center gap-1 whitespace-nowrap ${active ? "text-brand-300" : ""}`}
      >
        {label}
        {active && <span>{sortAsc ? "↑" : "↓"}</span>}
      </button>
    </th>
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
                  ? "bg-brand-600 text-adv-fg"
                  : done
                    ? "bg-brand-500/30 text-brand-300"
                    : "bg-adv-surface-2 text-adv-fg-faint"
              }`}
            >
              {done ? "✓" : n}
            </div>
            <span className={`text-sm ${active ? "text-adv-fg" : "text-adv-fg-faint"}`}>{label}</span>
            {i < labels.length - 1 && <span className="h-px w-8 bg-adv-surface-2" />}
          </div>
        );
      })}
    </div>
  );
}
