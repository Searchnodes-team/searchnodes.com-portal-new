"use client";

import { useState } from "react";
import { submitVendorSiteAction } from "@/lib/vendor-submissions";
import { Card, Field, PrimaryButton, inputClass } from "../ui";

export default function VendorForm() {
  const [domain, setDomain] = useState("");
  const [niche, setNiche] = useState("");
  const [country, setCountry] = useState("");
  const [da, setDa] = useState("");
  const [dr, setDr] = useState("");
  const [traffic, setTraffic] = useState("");
  const [askingPrice, setAskingPrice] = useState("");
  const [turnaroundDays, setTurnaroundDays] = useState("5");
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [notes, setNotes] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    const res = await submitVendorSiteAction({
      domain,
      niche,
      country,
      da: Number(da) || 0,
      dr: Number(dr) || 0,
      traffic: Number(traffic) || 0,
      askingPrice: Number(askingPrice) || 0,
      turnaroundDays: Number(turnaroundDays) || 5,
      contactName,
      contactEmail,
      notes,
    });
    setSubmitting(false);
    if (res.ok) {
      setDone(true);
    } else {
      setError(res.error ?? "Could not submit your site.");
    }
  }

  if (done) {
    return (
      <Card className="mt-8 p-6 text-center">
        <h2 className="font-heading text-lg font-bold">Thanks — we&apos;ve got it 🎉</h2>
        <p className="mt-2 text-sm text-adv-fg-muted">
          Our team will review <span className="text-adv-fg">{domain}</span> and reach out at{" "}
          {contactEmail} once it&apos;s been checked.
        </p>
      </Card>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="mt-8 space-y-4">
      <Card className="space-y-4 p-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Website domain" required>
            <input
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              placeholder="example.com"
              required
              className={inputClass}
            />
          </Field>
          <Field label="Primary niche">
            <input value={niche} onChange={(e) => setNiche(e.target.value)} className={inputClass} />
          </Field>
          <Field label="Country">
            <input value={country} onChange={(e) => setCountry(e.target.value)} className={inputClass} />
          </Field>
          <Field label="Turnaround (days)">
            <input
              type="number"
              min={1}
              value={turnaroundDays}
              onChange={(e) => setTurnaroundDays(e.target.value)}
              className={inputClass}
            />
          </Field>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Field label="Domain Authority (DA)">
            <input type="number" min={0} max={100} value={da} onChange={(e) => setDa(e.target.value)} className={inputClass} />
          </Field>
          <Field label="Domain Rating (DR)">
            <input type="number" min={0} max={100} value={dr} onChange={(e) => setDr(e.target.value)} className={inputClass} />
          </Field>
          <Field label="Monthly organic traffic">
            <input type="number" min={0} value={traffic} onChange={(e) => setTraffic(e.target.value)} className={inputClass} />
          </Field>
        </div>
        <Field label="Your asking price (USD)" required>
          <input
            type="number"
            min={0}
            value={askingPrice}
            onChange={(e) => setAskingPrice(e.target.value)}
            required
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
            <input
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              required
              className={inputClass}
            />
          </Field>
          <Field label="Email" required>
            <input
              type="email"
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              required
              className={inputClass}
            />
          </Field>
        </div>
        <Field label="Anything else we should know?">
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} className={inputClass} />
        </Field>
      </Card>

      {error && (
        <div className="rounded-lg border border-rose-400/30 bg-rose-400/10 px-4 py-2.5 text-sm text-rose-300">
          {error}
        </div>
      )}

      <PrimaryButton type="submit" disabled={submitting} className="w-full">
        {submitting ? "Submitting…" : "Submit Website"}
      </PrimaryButton>
    </form>
  );
}
