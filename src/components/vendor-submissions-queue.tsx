"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import type { VendorSubmission } from "@/lib/vendor-submissions";
import { approveVendorSubmissionAction, rejectVendorSubmissionAction } from "@/lib/vendor-submissions";
import { Badge } from "@/components/badge";

export default function VendorSubmissionsQueue({ submissions }: { submissions: VendorSubmission[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [actingOn, setActingOn] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function handle(id: string, action: "approve" | "reject") {
    setActingOn(id);
    setError(null);
    startTransition(async () => {
      const res =
        action === "approve" ? await approveVendorSubmissionAction(id) : await rejectVendorSubmissionAction(id);
      if (!res.ok) setError(res.error ?? "Something went wrong.");
      setActingOn(null);
      router.refresh();
    });
  }

  if (submissions.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-slate-300 bg-white px-6 py-12 text-center text-sm text-slate-400">
        No vendor submissions yet.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-700">
          {error}
        </div>
      )}
      {submissions.map((s) => (
        <div key={s.id} className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-medium text-slate-800">{s.domain}</span>
                <Badge>{s.status}</Badge>
              </div>
              <div className="mt-0.5 text-xs text-slate-500">
                {s.niche || "No niche given"} · {s.country || "No country given"} · DA {s.da} · DR {s.dr} ·{" "}
                {s.traffic.toLocaleString()} monthly traffic
              </div>
              <div className="mt-0.5 text-xs text-slate-500">
                Asking <span className="font-medium text-slate-700">${s.askingPrice}</span> · {s.turnaroundDays}d
                turnaround
              </div>
              <div className="mt-1 text-xs text-slate-400">
                {s.contactName} · {s.contactEmail}
              </div>
              {s.notes && <div className="mt-1 text-xs text-slate-500">{s.notes}</div>}
              {s.reviewedBy && (
                <div className="mt-1 text-[11px] text-slate-400">Reviewed by {s.reviewedBy}</div>
              )}
            </div>
            {s.status === "Pending" && (
              <div className="flex shrink-0 gap-2">
                <button
                  type="button"
                  disabled={pending && actingOn === s.id}
                  onClick={() => handle(s.id, "approve")}
                  className={clsx(
                    "rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700",
                    pending && actingOn === s.id && "opacity-50"
                  )}
                >
                  Approve
                </button>
                <button
                  type="button"
                  disabled={pending && actingOn === s.id}
                  onClick={() => handle(s.id, "reject")}
                  className={clsx(
                    "rounded-md border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50",
                    pending && actingOn === s.id && "opacity-50"
                  )}
                >
                  Reject
                </button>
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
