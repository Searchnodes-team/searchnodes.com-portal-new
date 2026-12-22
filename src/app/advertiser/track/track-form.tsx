"use client";

import { useState } from "react";
import Link from "next/link";
import { getClientRequestsByEmail, type ClientRequest } from "@/lib/client-requests";
import { Card, Field, PrimaryButton, STATUS_TONE, inputClass } from "../ui";

export default function TrackForm() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [results, setResults] = useState<ClientRequest[]>([]);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const requests = await getClientRequestsByEmail(email);
      setResults(requests);
      setSearched(true);
    } catch {
      setError("Something went wrong looking that up — try again in a moment.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <form onSubmit={handleSubmit}>
        <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-end">
          <div className="flex-1">
            <Field label="Email address" required>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className={inputClass}
                required
              />
            </Field>
          </div>
          <PrimaryButton type="submit" disabled={loading}>
            {loading ? "Searching…" : "Find My Orders"}
          </PrimaryButton>
        </Card>
      </form>

      {error && (
        <div className="mt-4 rounded-lg border border-rose-400/30 bg-rose-400/10 px-4 py-2.5 text-sm text-rose-300">
          {error}
        </div>
      )}

      {searched && !error && (
        <div className="mt-6">
          {results.length === 0 ? (
            <div className="rounded-xl border border-dashed border-adv-border py-10 text-center text-sm text-adv-fg-faint">
              No requests found for that email. Double-check it, or{" "}
              <Link href="/advertiser/order" className="text-brand-300 hover:text-brand-200">
                place a new order
              </Link>
              .
            </div>
          ) : (
            <div className="space-y-3">
              {results.map((req) => {
                const total = req.items.reduce((sum, i) => sum + i.price, 0);
                return (
                  <Link
                    key={req.id}
                    href={`/advertiser/request/${req.token}`}
                    className="block rounded-xl border border-adv-card-border bg-adv-card p-4 transition hover:border-brand-400/40"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-adv-fg">
                          {req.items.length} site{req.items.length === 1 ? "" : "s"} ·{" "}
                          {req.items
                            .slice(0, 2)
                            .map((i) => i.domain)
                            .join(", ")}
                          {req.items.length > 2 ? ", …" : ""}
                        </div>
                        <div className="mt-0.5 text-xs text-adv-fg-faint">
                          Submitted {new Date(req.createdAt).toLocaleDateString()}
                          {req.assignedTo ? ` · ${req.assignedTo}` : ""}
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <div
                          className={`text-xs font-semibold ${STATUS_TONE[req.status] ?? "text-adv-fg-muted"}`}
                        >
                          {req.status}
                        </div>
                        <div className="font-heading mt-1 font-bold text-adv-fg">${total}</div>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
