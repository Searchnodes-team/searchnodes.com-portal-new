"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore, type ReactNode } from "react";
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
  { href: "/advertiser", label: "Dashboard", icon: <Icon path="M3 10l9-7 9 7v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-9z" /> },
  {
    href: "/advertiser/order",
    label: "Publisher Marketplace",
    icon: <Icon path="M3 9.5 12 4l9 5.5V19a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1V9.5z" />,
  },
  {
    href: "/advertiser/custom-request",
    label: "Request a Custom Shortlist",
    icon: <Icon path="M9 11l3 3L22 4M3 12a9 9 0 1 0 9-9" />,
  },
  {
    href: "/advertiser/track",
    label: "Track My Orders",
    icon: <Icon path="M9 12h6m-6 4h6M7 4h7l5 5v11a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z" />,
  },
];

/**
 * The richer in-request "workspace" nav — shown only once a client is
 * viewing a specific request via its tracking link (the closest real
 * equivalent we have to a logged-in dashboard). All four extra items point
 * at sections of that same request page rather than separate routes, since
 * a client only ever has one "campaign" in the real system today.
 */
const WORKSPACE_SECTION_ITEMS: NavItem[] = [
  {
    href: "#orders",
    label: "My Orders",
    icon: <Icon path="M4 6h16M4 12h16M4 18h7" />,
  },
  {
    href: "#live-links",
    label: "Live Links",
    icon: <Icon path="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1.5 1.5M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1.5-1.5" />,
  },
  {
    href: "#billing",
    label: "Billing",
    icon: <Icon path="M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7zM3 10h18" />,
  },
  {
    href: "#reports",
    label: "Reports",
    icon: <Icon path="M8 17v-5m4 5v-9m4 9V9M5 21h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2z" />,
  },
];

const THEME_KEY = "sn-advertiser-theme";
const THEME_EVENT = "sn-advertiser-theme-change";

// Synced via useSyncExternalStore rather than useState+useEffect: localStorage
// is an external store, and this pattern avoids both a hydration mismatch
// (server has no localStorage, so getServerSnapshot always returns "dark")
// and a setState-in-effect flash. Writing the preference dispatches a custom
// event so every subscribed component (just this one) re-reads immediately —
// the native "storage" event alone only fires in *other* tabs.
function subscribeToTheme(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(THEME_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(THEME_EVENT, callback);
  };
}
function getThemeSnapshot(): "dark" | "light" {
  return window.localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light";
}
function getThemeServerSnapshot(): "dark" | "light" {
  return "light";
}

function ThemeToggle({ theme, onToggle }: { theme: "dark" | "light"; onToggle: () => void }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
      className="flex items-center gap-1.5 rounded-lg border border-adv-border bg-adv-surface-1 px-3 py-2 text-xs font-medium text-adv-fg-muted transition hover:bg-adv-surface-2 hover:text-adv-fg"
    >
      {theme === "dark" ? (
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.75}>
          <path
            d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8z"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.75}>
          <circle cx="12" cy="12" r="4.5" />
          <path
            d="M12 2.5v2M12 19.5v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M2.5 12h2M19.5 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4"
            strokeLinecap="round"
          />
        </svg>
      )}
      {theme === "dark" ? "Dark" : "Light"}
    </button>
  );
}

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
  const theme = useSyncExternalStore(subscribeToTheme, getThemeSnapshot, getThemeServerSnapshot);

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    window.localStorage.setItem(THEME_KEY, next);
    window.dispatchEvent(new Event(THEME_EVENT));
  }

  const items: NavItem[] = activeRequestToken
    ? [
        {
          href: `/advertiser/request/${activeRequestToken}`,
          label: "Dashboard",
          icon: <Icon path="M3 10l9-7 9 7v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-9z" />,
        },
        ...WORKSPACE_SECTION_ITEMS.map((item) => ({ ...item, href: `/advertiser/request/${activeRequestToken}${item.href}` })),
        { href: "/advertiser/order", label: "Publisher Marketplace", icon: NAV_ITEMS[1].icon },
        { href: "/advertiser/custom-request", label: "Request a Custom Shortlist", icon: NAV_ITEMS[2].icon },
      ]
    : NAV_ITEMS;

  const chatHref = activeRequestToken ? "#chat" : null;

  return (
    <div data-theme={theme === "dark" ? "dark" : undefined} className="mx-auto flex min-h-screen max-w-7xl bg-adv-bg">
      <aside className="no-print hidden w-64 shrink-0 flex-col border-r border-adv-border bg-adv-card px-4 py-6 shadow-[1px_0_2px_rgba(23,23,40,0.04)] sm:flex">
        <Link href="/advertiser" className="font-heading px-2 text-lg font-bold tracking-tight text-adv-fg">
          Search<span className="text-brand-500">Nodes</span>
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
                    ? "bg-brand-500 text-white shadow-[0_4px_10px_rgba(109,79,235,0.25)]"
                    : "text-adv-fg-muted hover:bg-adv-surface-2 hover:text-adv-fg"
                )}
              >
                {item.icon}
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto rounded-xl border border-adv-border bg-adv-surface-2 p-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-500 text-xs font-bold text-white">
              {(clientName ?? "?").slice(0, 1).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm font-medium text-adv-fg">{clientName ?? "Guest"}</div>
              <div className="truncate text-xs text-adv-fg-faint">{clientSubtitle ?? "SearchNodes Client"}</div>
            </div>
          </div>
        </div>
      </aside>

      <main className="min-w-0 flex-1 bg-adv-bg px-5 py-6 text-adv-fg sm:px-8 sm:py-8">
        <div className="no-print mb-5 flex items-center justify-between gap-3">
          <Link href="/advertiser" className="font-heading text-lg font-bold tracking-tight text-adv-fg sm:hidden">
            Search<span className="text-brand-500">Nodes</span>
          </Link>
          <span className="hidden text-xs text-adv-fg-faint sm:inline">
            Need anything? Reach out any time.
          </span>
          <div className="ml-auto flex items-center gap-2">
            <a
              href={chatHref ?? "mailto:support@searchnodes.com"}
              className="rounded-lg border border-adv-border bg-adv-surface-1 px-3 py-2 text-xs font-medium text-adv-fg-muted shadow-[0_1px_2px_rgba(23,23,40,0.04)] transition hover:bg-adv-surface-2 hover:text-adv-fg"
            >
              Message Support
            </a>
            <ThemeToggle theme={theme} onToggle={toggleTheme} />
          </div>
        </div>
        {children}
      </main>
    </div>
  );
}
