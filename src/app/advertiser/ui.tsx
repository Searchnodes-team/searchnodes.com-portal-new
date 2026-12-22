import clsx from "clsx";
import Link from "next/link";
import type { ReactNode } from "react";

/** Shared visual primitives for the public client-facing catalog — dark
 *  near-black navy background with a violet brand accent as the primary
 *  action color throughout (matching the AI Studio reference design this
 *  portal is built from), Montserrat headlines over Plus Jakarta Sans body
 *  text. Amber/gold is kept only as a rare secondary badge tone, never as
 *  the default button or price color. */

export function Pill({ children, tone = "violet" }: { children: ReactNode; tone?: "violet" | "gold" }) {
  return (
    <span
      className={clsx(
        "inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-medium tracking-wide",
        tone === "gold"
          ? "border-gold-400/25 bg-gold-400/10 text-gold-400"
          : "border-brand-500/30 bg-brand-500/10 text-brand-400"
      )}
    >
      {children}
    </span>
  );
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={clsx("rounded-2xl border border-adv-card-border bg-adv-card", className)}>
      {children}
    </div>
  );
}

export function PrimaryButton({
  children,
  href,
  onClick,
  type = "button",
  disabled,
  className,
}: {
  children: ReactNode;
  href?: string;
  onClick?: () => void;
  type?: "button" | "submit";
  disabled?: boolean;
  className?: string;
}) {
  const cls = clsx(
    "inline-flex items-center justify-center gap-2 rounded-lg bg-brand-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-brand-500 disabled:cursor-not-allowed disabled:opacity-50",
    className
  );
  if (href) {
    return (
      <Link href={href} className={cls}>
        {children}
      </Link>
    );
  }
  return (
    <button type={type} onClick={onClick} disabled={disabled} className={cls}>
      {children}
    </button>
  );
}

export function OutlineButton({
  children,
  href,
  onClick,
  type = "button",
  disabled,
  className,
}: {
  children: ReactNode;
  href?: string;
  onClick?: () => void;
  type?: "button" | "submit";
  disabled?: boolean;
  className?: string;
}) {
  const cls = clsx(
    "inline-flex items-center justify-center gap-2 rounded-lg border border-adv-border bg-adv-surface-1 px-6 py-3 text-sm font-semibold text-adv-fg transition hover:bg-adv-surface-2 disabled:cursor-not-allowed disabled:opacity-50",
    className
  );
  if (href) {
    return (
      <Link href={href} className={cls}>
        {children}
      </Link>
    );
  }
  return (
    <button type={type} onClick={onClick} disabled={disabled} className={cls}>
      {children}
    </button>
  );
}

export function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div>
      <div className="font-heading text-2xl font-extrabold text-adv-fg">{value}</div>
      <div className="mt-0.5 text-xs text-adv-fg-muted">{label}</div>
    </div>
  );
}

/** The dark "Welcome back" banner at the top of every dashboard-style page,
 *  with a row of stat tiles and up to two action buttons. */
export function WelcomeBanner({
  title,
  subtitle,
  stats,
  primary,
  secondary,
}: {
  title: string;
  subtitle: string;
  stats: { value: string; label: string }[];
  primary?: ReactNode;
  secondary?: ReactNode;
}) {
  return (
    <Card className="overflow-hidden">
      <div className="relative flex flex-wrap items-start justify-between gap-4 overflow-hidden p-6 pb-5">
        <div
          className="pointer-events-none absolute -right-16 -top-24 h-56 w-56 rounded-full opacity-25 blur-3xl"
          style={{ background: "radial-gradient(circle, var(--brand-500), transparent 70%)" }}
        />
        <div className="relative">
          <h1 className="font-heading text-xl font-extrabold sm:text-2xl">{title}</h1>
          <p className="mt-1 text-sm text-adv-fg-muted">{subtitle}</p>
        </div>
        {(primary || secondary) && (
          <div className="relative flex shrink-0 flex-wrap items-center gap-2">
            {secondary}
            {primary}
          </div>
        )}
      </div>
      <div className="relative grid grid-cols-2 gap-4 border-t border-adv-border bg-adv-bg-soft px-6 py-5 sm:grid-cols-4">
        {stats.map((s) => (
          <Stat key={s.label} value={s.value} label={s.label} />
        ))}
      </div>
    </Card>
  );
}

/** One of the clickable category tiles in a "Place a New Order" style grid. */
export function ServiceTile({
  icon,
  title,
  description,
  href,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  href: string;
}) {
  return (
    <Link
      href={href}
      className="group rounded-xl border border-adv-card-border bg-adv-card p-4 transition hover:border-brand-400/40 hover:bg-adv-surface-1"
    >
      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-400/10 text-brand-300">
        {icon}
      </div>
      <div className="font-heading mt-3 text-sm font-bold text-adv-fg">{title}</div>
      <p className="mt-1 text-xs text-adv-fg-muted">{description}</p>
      <span className="mt-3 inline-block text-xs font-medium text-brand-300 opacity-0 transition group-hover:opacity-100">
        Get started →
      </span>
    </Link>
  );
}

/** The assigned sales rep / CRM owner, shown to the client once a request
 *  has been assigned — mirrors the "Account Manager" field competitors
 *  surface in account settings. */
export function AccountManagerCard({ name }: { name: string | null }) {
  return (
    <Card className="p-4">
      <div className="text-xs font-medium uppercase tracking-wide text-adv-fg-faint">Your Account Manager</div>
      <div className="mt-3 flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-400 to-brand-600 text-sm font-bold text-white">
          {name ? name.slice(0, 1).toUpperCase() : "?"}
        </div>
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold text-adv-fg">{name ?? "Not yet assigned"}</div>
          <div className="text-xs text-adv-fg-faint">
            {name ? "SearchNodes team" : "We'll assign someone shortly"}
          </div>
        </div>
      </div>
      <a
        href="#chat"
        className="mt-3 block w-full rounded-lg border border-adv-border bg-adv-surface-1 py-2 text-center text-xs font-medium text-adv-fg-muted transition hover:bg-adv-surface-2 hover:text-adv-fg"
      >
        Message {name ? name.split(" ")[0] : "the team"}
      </a>
    </Card>
  );
}

/** A small trust/benefit callout — three sit side by side under the fold. */
export function TrustTile({ title, description }: { title: string; description: string }) {
  return (
    <div className="rounded-xl border border-adv-card-border bg-adv-card/60 p-4">
      <div className="font-heading text-sm font-bold text-adv-fg">{title}</div>
      <p className="mt-1 text-xs text-adv-fg-muted">{description}</p>
    </div>
  );
}

export function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <div>
      <div className="mb-1.5 text-xs font-medium uppercase tracking-wide text-adv-fg-muted">
        {label}
        {required && <span className="ml-1 text-brand-300">*</span>}
      </div>
      {children}
    </div>
  );
}

/** Status → text-color mapping for a client_requests.status value, shared
 *  between the single-request tracking page and the email lookup page. */
export const STATUS_TONE: Record<string, string> = {
  New: "text-adv-fg-muted",
  Assigned: "text-brand-300",
  "In talks": "text-brand-300",
  Won: "text-emerald-400",
  Lost: "text-rose-400",
};

export const inputClass =
  "w-full rounded-lg border border-adv-border bg-adv-surface-1 px-3.5 py-2.5 text-sm text-adv-fg placeholder:text-adv-fg-faint focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/20";
