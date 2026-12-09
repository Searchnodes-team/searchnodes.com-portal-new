import { getCatalogFilterOptions, getCatalogSites } from "@/lib/catalog";
import AdvertiserShell from "../shell";
import OrderFlow from "./order-flow";

// Inventory is read from the database (and will later come from a live
// Google Sheet), so this must never be statically prerendered/cached.
export const dynamic = "force-dynamic";

export default async function OrderPage() {
  const [sites, filterOptions] = await Promise.all([getCatalogSites(), getCatalogFilterOptions()]);
  return (
    <AdvertiserShell>
      <OrderFlow sites={sites} niches={filterOptions.niches} countries={filterOptions.countries} />
    </AdvertiserShell>
  );
}
