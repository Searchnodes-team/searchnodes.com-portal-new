import clsx from "clsx";

const STATUS_COLORS: Record<string, string> = {
  Live: "bg-emerald-100 text-emerald-700",
  "Not started": "bg-slate-100 text-slate-600",
  "Writing article": "bg-sky-100 text-sky-700",
  "In progress": "bg-sky-100 text-sky-700",
  "Waiting for advance payment": "bg-amber-100 text-amber-700",
  "Waiting for new deal": "bg-amber-100 text-amber-700",
  "Request rejected": "bg-rose-100 text-rose-700",
  New: "bg-slate-100 text-slate-600",
  "Live - please check": "bg-sky-100 text-sky-700",
  Completed: "bg-emerald-100 text-emerald-700",
  Issue: "bg-rose-100 text-rose-700",
  Done: "bg-emerald-100 text-emerald-700",
  Pending: "bg-amber-100 text-amber-700",
  "Advance requested": "bg-orange-100 text-orange-700",
  Paid: "bg-emerald-100 text-emerald-700",
  "Not paid": "bg-slate-100 text-slate-600",
  Earned: "bg-slate-100 text-slate-600",
  Payable: "bg-sky-100 text-sky-700",
};

export function Badge({ children }: { children: string }) {
  const color = STATUS_COLORS[children] ?? "bg-slate-100 text-slate-600";
  return (
    <span className={clsx("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium", color)}>
      {children}
    </span>
  );
}

export function AgeBadge({ days, late }: { days: number; late: boolean }) {
  return (
    <span
      className={clsx(
        "inline-flex items-center rounded px-1.5 py-0.5 text-xs font-semibold",
        late ? "bg-red-100 text-red-700" : "text-slate-500"
      )}
    >
      {days}d
    </span>
  );
}
