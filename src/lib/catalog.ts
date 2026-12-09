import { sql, ensureSchema } from "./db";

/**
 * The public client-facing catalog (advertiser.searchnodes.com). No real
 * inventory source is connected yet — Ahmad's plan is to read this from his
 * Google Sheet, the same read-only pattern as the Orders sheet (see
 * sheets.ts). Until that's wired up, catalog_sites holds a seeded mock
 * inventory so the whole client flow is fully usable today. Swapping in the
 * real source later only means rewriting getCatalogSites() below — nothing
 * about the pages, the request flow, or the admin side needs to change.
 */

export interface CatalogSite {
  id: string;
  domain: string;
  niche: string;
  country: string;
  da: number;
  dr: number;
  traffic: number;
  price: number;
  turnaroundDays: number;
}

export interface CatalogFilters {
  niche?: string;
  country?: string;
  minDr?: number;
  minDa?: number;
  minTraffic?: number;
  maxPrice?: number;
  search?: string;
  sort?: "price_asc" | "price_desc" | "dr_desc" | "traffic_desc";
}

interface CatalogSiteRow {
  id: string;
  domain: string;
  niche: string;
  country: string;
  da: number;
  dr: number;
  traffic: number;
  price: string;
  turnaround_days: number;
}

function rowToSite(r: CatalogSiteRow): CatalogSite {
  return {
    id: r.id,
    domain: r.domain,
    niche: r.niche,
    country: r.country,
    da: r.da,
    dr: r.dr,
    traffic: r.traffic,
    price: Number(r.price),
    turnaroundDays: r.turnaround_days,
  };
}

/** A realistic starter catalog so the browse/request flow is usable before
 *  the real Google Sheet inventory is connected. */
const SEED_SITES: Omit<CatalogSite, "id">[] = [
  { domain: "techinsightsdaily.com", niche: "Technology", country: "United States", da: 58, dr: 61, traffic: 42000, price: 220, turnaroundDays: 5 },
  { domain: "saaslaunchpad.io", niche: "SaaS", country: "United States", da: 52, dr: 55, traffic: 18000, price: 190, turnaroundDays: 5 },
  { domain: "growthmarketinghub.com", niche: "Marketing", country: "United States", da: 61, dr: 64, traffic: 65000, price: 280, turnaroundDays: 4 },
  { domain: "financewiseguide.com", niche: "Finance", country: "United Kingdom", da: 55, dr: 58, traffic: 31000, price: 250, turnaroundDays: 6 },
  { domain: "legalcounselnews.com", niche: "Legal", country: "United States", da: 64, dr: 67, traffic: 22000, price: 320, turnaroundDays: 7 },
  { domain: "healthandwellbeing.net", niche: "Health", country: "Canada", da: 48, dr: 50, traffic: 54000, price: 180, turnaroundDays: 5 },
  { domain: "realestateinsider.com", niche: "Real Estate", country: "United States", da: 59, dr: 62, traffic: 38000, price: 240, turnaroundDays: 5 },
  { domain: "travelwanderlust.com", niche: "Travel", country: "Australia", da: 44, dr: 47, traffic: 71000, price: 150, turnaroundDays: 4 },
  { domain: "ecombusinesstips.com", niche: "Ecommerce", country: "United States", da: 50, dr: 53, traffic: 26000, price: 200, turnaroundDays: 5 },
  { domain: "fintechfrontier.com", niche: "Fintech", country: "United States", da: 67, dr: 70, traffic: 19000, price: 350, turnaroundDays: 6 },
  { domain: "modernlifestylemag.com", niche: "Lifestyle", country: "United Kingdom", da: 46, dr: 49, traffic: 48000, price: 160, turnaroundDays: 4 },
  { domain: "devopsdaily.net", niche: "Technology", country: "Germany", da: 54, dr: 57, traffic: 15000, price: 210, turnaroundDays: 5 },
  { domain: "startupgrowthlab.com", niche: "Business", country: "United States", da: 60, dr: 63, traffic: 33000, price: 260, turnaroundDays: 5 },
  { domain: "cryptomarketwatch.io", niche: "Crypto", country: "United States", da: 45, dr: 48, traffic: 58000, price: 170, turnaroundDays: 4 },
  { domain: "homeandgardendigest.com", niche: "Home Improvement", country: "Canada", da: 42, dr: 45, traffic: 44000, price: 140, turnaroundDays: 4 },
  { domain: "digitalnomadlife.com", niche: "Travel", country: "United States", da: 49, dr: 52, traffic: 36000, price: 180, turnaroundDays: 5 },
  { domain: "b2bsalesinsights.com", niche: "Business", country: "United States", da: 63, dr: 66, traffic: 21000, price: 300, turnaroundDays: 6 },
  { domain: "parentingmodern.com", niche: "Parenting", country: "United Kingdom", da: 41, dr: 44, traffic: 52000, price: 130, turnaroundDays: 4 },
  { domain: "fitnessandperform.com", niche: "Fitness", country: "United States", da: 51, dr: 54, traffic: 47000, price: 195, turnaroundDays: 5 },
  { domain: "autoindustrytoday.com", niche: "Automotive", country: "United States", da: 56, dr: 59, traffic: 28000, price: 230, turnaroundDays: 5 },
  { domain: "cloudcomputingreview.com", niche: "Technology", country: "United States", da: 69, dr: 72, traffic: 24000, price: 380, turnaroundDays: 7 },
  { domain: "edtechnewsroom.com", niche: "Education", country: "United States", da: 47, dr: 50, traffic: 19000, price: 165, turnaroundDays: 5 },
  { domain: "foodanddrinkjournal.com", niche: "Food", country: "Australia", da: 43, dr: 46, traffic: 61000, price: 150, turnaroundDays: 4 },
  { domain: "propertyinvestortoday.com", niche: "Real Estate", country: "United Kingdom", da: 57, dr: 60, traffic: 17000, price: 245, turnaroundDays: 6 },
  { domain: "cybersecuritypulse.com", niche: "Cybersecurity", country: "United States", da: 65, dr: 68, traffic: 23000, price: 330, turnaroundDays: 6 },
  { domain: "greenlivingmag.com", niche: "Sustainability", country: "Canada", da: 40, dr: 43, traffic: 39000, price: 125, turnaroundDays: 4 },
  { domain: "retailtrendsweekly.com", niche: "Ecommerce", country: "United States", da: 53, dr: 56, traffic: 29000, price: 215, turnaroundDays: 5 },
  { domain: "humanresourcestoday.com", niche: "Business", country: "United States", da: 58, dr: 61, traffic: 16000, price: 240, turnaroundDays: 5 },
  { domain: "mentalhealthtoday.net", niche: "Health", country: "United States", da: 62, dr: 65, traffic: 41000, price: 290, turnaroundDays: 6 },
  { domain: "petcarecentral.com", niche: "Pets", country: "United States", da: 44, dr: 47, traffic: 55000, price: 150, turnaroundDays: 4 },
];

/** Inserts the seed catalog the first time there's nothing in the table.
 *  Safe to call on every page load — only writes when the table is empty. */
async function ensureCatalogSeeded(): Promise<void> {
  const [{ count }] = (await sql`SELECT COUNT(*)::int AS count FROM catalog_sites`) as unknown as {
    count: number;
  }[];
  if (count > 0) return;
  for (const s of SEED_SITES) {
    await sql`
      INSERT INTO catalog_sites (domain, niche, country, da, dr, traffic, price, turnaround_days)
      VALUES (${s.domain}, ${s.niche}, ${s.country}, ${s.da}, ${s.dr}, ${s.traffic}, ${s.price}, ${s.turnaroundDays})
    `;
  }
}

/** Every available site, newest-filter-friendly — small dataset (mock or,
 *  later, a Sheet-synced catalog in the low thousands), so filtering/sorting
 *  happens in JS rather than building dynamic SQL. */
export async function getCatalogSites(filters: CatalogFilters = {}): Promise<CatalogSite[]> {
  await ensureSchema();
  try {
    await ensureCatalogSeeded();
    const rows = (await sql`
      SELECT * FROM catalog_sites WHERE available = true ORDER BY domain ASC
    `) as unknown as CatalogSiteRow[];
    let sites = rows.map(rowToSite);

    if (filters.niche) sites = sites.filter((s) => s.niche === filters.niche);
    if (filters.country) sites = sites.filter((s) => s.country === filters.country);
    if (filters.minDr) sites = sites.filter((s) => s.dr >= filters.minDr!);
    if (filters.minDa) sites = sites.filter((s) => s.da >= filters.minDa!);
    if (filters.minTraffic) sites = sites.filter((s) => s.traffic >= filters.minTraffic!);
    if (filters.maxPrice) sites = sites.filter((s) => s.price <= filters.maxPrice!);
    if (filters.search) {
      const q = filters.search.toLowerCase();
      sites = sites.filter((s) => s.domain.toLowerCase().includes(q) || s.niche.toLowerCase().includes(q));
    }

    switch (filters.sort) {
      case "price_asc":
        sites.sort((a, b) => a.price - b.price);
        break;
      case "price_desc":
        sites.sort((a, b) => b.price - a.price);
        break;
      case "dr_desc":
        sites.sort((a, b) => b.dr - a.dr);
        break;
      case "traffic_desc":
        sites.sort((a, b) => b.traffic - a.traffic);
        break;
    }
    return sites;
  } catch {
    return [];
  }
}

export async function getCatalogFilterOptions(): Promise<{ niches: string[]; countries: string[] }> {
  const sites = await getCatalogSites();
  return {
    niches: Array.from(new Set(sites.map((s) => s.niche))).sort(),
    countries: Array.from(new Set(sites.map((s) => s.country))).sort(),
  };
}

export async function getCatalogSiteByDomain(domain: string): Promise<CatalogSite | undefined> {
  const sites = await getCatalogSites();
  return sites.find((s) => s.domain === domain);
}
