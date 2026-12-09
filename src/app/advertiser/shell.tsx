"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import clsx from "clsx";

interface NavItem {
  href: string;
  label: string;
  icon: ReactNode;
}

function Icon({ path }: { path: string }) {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth={1.75}>
      <path d={path} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const NAV_ITEMS: NavItem[] = [
  { href: "/advertiser", label: "Overview", icon: <Icon path="M3 10l9-7 9 7v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-9z" /> },
  {
    href: "/advertiser/order",
    label: "Place New Order",
    icon: <Icon path="M12 5v14m-7-7h14" />,
  },
  {
    href: "/advertiser/sell-your-site",
    label: "Sell Your Site",
    icon: <Icon path="M3 12h18M12 3c2.5 2.6 4 5.8 4 9s-1.5 6.4-4 9c-2.5-2.6-4-5.8-4-9s1.5-6.4 4-9z" />,
  },
];

export default function AdvertiserShell({
  children,
  clientName,
  clientSubtitle,
  activeRequestToken,
}: {
  children: ReactNode;
  /** Shown in the sidebar's identity chip once a client has a tracking link. */
  clientName?: string;
  clientSubtitle?: string;
  /** When viewing a specific request, adds a "My Request" nav item pointing at it. */
  activeRequestToken?: string;
}) {
  const pathname = usePathname();

  const items: NavItem[] = activeRequestToken
    ? [
        {
          href: `/advertiser/request/${activeRequestToken}`,
          label: "My Request",
          icon: <Icon path="M9 12h6m-6 4h6M7 4h7l5 5v11a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z" />,
        },
        ...NAV_ITEMS,
      ]
    : NAV_ITEMS;

  return (
    <div className="mx-auto flex min-h-screen max-w-7xl">
      <aside className="hidden w-64 shrink-0 flex-col border-r border-white/10 bg-brand-ink/60 px-4 py-6 sm:flex">
        <Link href="/advertiser" className="font-heading px-2 text-lg font-extrabold tracking-tight">
          Search<span className="sn-wordmark-accent">Nodes</span>
        </Link>

        <nav className="mt-8 flex flex-1 flex-col gap-1">
          {items.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={clsx(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition",
                  active
                    ? "border-l-2 border-gold-400 bg-brand-500/15 text-white"
                    : "border-l-2 border-transparent text-white/55 hover:bg-white/5 hover:text-white"
                )}
              >
                {item.icon}
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto rounded-xl border border-brand-card-border bg-brand-card p-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-gold-500 to-gold-600 text-xs font-bold text-white">
              {(clientName ?? "?").slice(0, 1).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm font-medium text-white">{clientName ?? "Guest"}</div>
              <div className="truncate text-xs text-white/40">{clientSubtitle ?? "SearchNodes Client"}</div>
            </div>
          </div>
        </div>
      </aside>

      <main className="min-w-0 flex-1 px-5 py-6 sm:px-8 sm:py-8">{children}</main>
    </div>
  );
}
