/**
 * A single branded strip of headline figures instead of a row of identical
 * white cards — ties a dashboard page back to the nav bar's dark ink +
 * violet identity rather than reading as a generic admin-template.
 */
export function StatsStrip({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-col divide-y divide-white/10 overflow-hidden rounded-2xl bg-brand-ink text-white shadow-sm sm:flex-row sm:divide-x sm:divide-y-0">
      {children}
    </div>
  );
}

export function StatItem({
  label,
  value,
  warn,
}: {
  label: string;
  value: string;
  warn?: boolean;
}) {
  return (
    <div className="flex-1 px-5 py-4">
      <div className="flex items-center gap-1.5 text-sm text-white/60">
        {warn && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />}
        {label}
      </div>
      <div className="mt-1 text-2xl font-semibold tabular-nums">{value}</div>
    </div>
  );
}
