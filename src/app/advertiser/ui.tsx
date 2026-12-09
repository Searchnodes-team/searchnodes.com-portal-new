import clsx from "clsx";
import Link from "next/link";
import type { ReactNode } from "react";

/** Shared visual primitives for the public client-facing catalog, matching
 *  searchnodes.com's own design language (confirmed against the live site):
 *  near-black navy background, violet brand accent, amber/gold for
 *  "premium"/primary-action emphasis, Montserrat headlines over Plus
 *  Jakarta Sans body text. */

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
    <div className={clsx("rounded-2xl border border-brand-card-border bg-brand-card", className)}>
      {children}
    </div>
  );
}

export function GoldButton({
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
    "inline-flex items-center justify-center gap-2 rounded-lg bg-gradient-to-br from-gold-500 to-gold-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-gold-600/20 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50",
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
    "inline-flex items-center justify-center gap-2 rounded-lg border border-white/30 bg-white/8 px-6 py-3 text-sm font-semibold text-white transition hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-50",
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
      <div className="font-heading text-2xl font-extrabold text-white">{value}</div>
      <div className="mt-0.5 text-xs text-white/50">{label}</div>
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
      <div className="mb-1.5 text-xs font-medium uppercase tracking-wide text-white/50">
        {label}
        {required && <span className="ml-1 text-gold-400">*</span>}
      </div>
      {children}
    </div>
  );
}

export const inputClass =
  "w-full rounded-lg border border-white/15 bg-white/5 px-3.5 py-2.5 text-sm text-white placeholder:text-white/30 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/20";
