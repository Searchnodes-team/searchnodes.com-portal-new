import { Space_Grotesk, IBM_Plex_Sans, IBM_Plex_Mono } from "next/font/google";

// Client-portal type system, scoped to this route segment only — the
// internal team portal and public marketing pages keep their own fonts
// (Plus Jakarta Sans / Montserrat), so this never touches those bundles.
const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-heading-display",
  display: "swap",
});
const ibmPlexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-advertiser-sans",
  display: "swap",
});
const ibmPlexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-advertiser-mono",
  display: "swap",
});

export const metadata = {
  title: "SearchNodes: Request Link Building",
  description: "Browse our verified publisher inventory and request link placements directly.",
};

export default function AdvertiserLayout({ children }: { children: React.ReactNode }) {
  return (
    <div
      className={`${spaceGrotesk.variable} ${ibmPlexSans.variable} ${ibmPlexMono.variable} font-adv-sans min-h-screen bg-adv-bg text-adv-fg`}
    >
      {children}
    </div>
  );
}
