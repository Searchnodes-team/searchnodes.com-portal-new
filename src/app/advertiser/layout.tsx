import { Montserrat } from "next/font/google";

// Headline font on searchnodes.com's own marketing pages (confirmed via the
// live site: h1 computed font-family is Montserrat, weight 800). Scoped to
// this route segment only — the internal portal keeps Plus Jakarta Sans for
// everything, so this never touches that bundle.
const montserrat = Montserrat({
  subsets: ["latin"],
  weight: ["700", "800"],
  variable: "--font-montserrat",
  display: "swap",
});

export const metadata = {
  title: "SearchNodes — Request Link Building",
  description: "Browse our verified publisher inventory and request link placements directly.",
};

export default function AdvertiserLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${montserrat.variable} min-h-screen bg-brand-ink text-white`}>{children}</div>
  );
}
