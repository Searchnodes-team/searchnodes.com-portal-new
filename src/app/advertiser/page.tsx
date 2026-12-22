import { getCatalogFilterOptions, getCatalogSites } from "@/lib/catalog";
import AdvertiserShell from "./shell";
import { PrimaryButton, OutlineButton, ServiceTile, TrustTile, WelcomeBanner } from "./ui";

export const dynamic = "force-dynamic";

export default async function AdvertiserLandingPage() {
  const [sites, filterOptions] = await Promise.all([getCatalogSites(), getCatalogFilterOptions()]);
  const avgDr = sites.length ? Math.round(sites.reduce((s, x) => s + x.dr, 0) / sites.length) : 0;
  const avgPrice = sites.length ? Math.round(sites.reduce((s, x) => s + x.price, 0) / sites.length) : 0;
  const topSites = [...sites].sort((a, b) => b.dr - a.dr).slice(0, 3);

  return (
    <AdvertiserShell>
      <div className="space-y-6">
        <WelcomeBanner
          title="Place your link building order"
          subtitle="Browse real, vetted publisher sites and tell us your requirements — our team takes it from there."
          stats={[
            { value: `${sites.length}`, label: "Sites in inventory" },
            { value: `${filterOptions.niches.length}`, label: "Niches covered" },
            { value: `DR${avgDr}`, label: "Average link quality" },
            { value: `$${avgPrice}`, label: "Average price" },
          ]}
          primary={<PrimaryButton href="/advertiser/order">+ Place New Order</PrimaryButton>}
          secondary={<OutlineButton href="https://searchnodes.com">About Us</OutlineButton>}
        />

        <div>
          <h2 className="font-heading mb-3 text-sm font-bold uppercase tracking-wide text-adv-fg-muted">
            What are you looking for?
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <ServiceTile
              href="/advertiser/order"
              title="Guest Posts"
              description="New articles published on relevant sites, with your link and anchor text inside."
              icon={
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.75}>
                  <path
                    d="M4 19.5V6a2 2 0 0 1 2-2h13v15.5a1 1 0 0 1-1 1H6a2 2 0 0 1-2-1zM8 8h8M8 12h8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              }
            />
            <ServiceTile
              href="/advertiser/order"
              title="Link Insertions"
              description="Your link added into an existing, already-ranking page — faster turnaround."
              icon={
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.75}>
                  <path
                    d="M9 15l6-6M10 7l1-1a3.5 3.5 0 1 1 5 5l-1 1M14 17l-1 1a3.5 3.5 0 1 1-5-5l1-1"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              }
            />
            <ServiceTile
              href="/advertiser/order"
              title="Premium Placements"
              description="High-authority, high-traffic sites for brands that want the strongest signal."
              icon={
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.75}>
                  <path
                    d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6-5.4-3-5.4 3 1.2-6-4.5-4.2 6.1-.7z"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              }
            />
          </div>
        </div>

        <div>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-heading text-sm font-bold uppercase tracking-wide text-adv-fg-muted">
              Top Picks This Week
            </h2>
            <a href="/advertiser/order" className="text-xs font-medium text-brand-300 hover:text-brand-200">
              Browse all {sites.length} sites →
            </a>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {topSites.map((site) => (
              <a
                key={site.id}
                href="/advertiser/order"
                className="rounded-xl border border-adv-card-border bg-adv-card p-4 transition hover:border-brand-400/40"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="truncate font-medium text-adv-fg">{site.domain}</span>
                  <span className="font-heading shrink-0 font-bold text-adv-fg">${site.price}</span>
                </div>
                <div className="mt-1 text-xs text-adv-fg-faint">{site.niche}</div>
                <div className="mt-2 flex gap-3 text-xs text-adv-fg-muted">
                  <span>
                    DA <span className="font-semibold text-adv-fg">{site.da}</span>
                  </span>
                  <span>
                    DR <span className="font-semibold text-adv-fg">{site.dr}</span>
                  </span>
                </div>
              </a>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <TrustTile
            title="100% White Hat"
            description="Every placement follows Google's guidelines — no PBNs, no link farms."
          />
          <TrustTile
            title="Verified Metrics"
            description="DA, DR and traffic figures are checked before a site ever reaches the catalog."
          />
          <TrustTile
            title="A Dedicated Rep"
            description="Every request is assigned to a real person on our team, not a ticket queue."
          />
        </div>
      </div>
    </AdvertiserShell>
  );
}
