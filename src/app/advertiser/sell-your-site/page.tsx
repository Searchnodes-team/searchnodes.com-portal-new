import { Pill } from "../ui";
import VendorForm from "./vendor-form";

export default function SellYourSitePage() {
  return (
    <div className="mx-auto max-w-2xl px-6 py-12">
      <div className="mb-8 flex items-center justify-between">
        <a href="/advertiser" className="font-heading text-lg font-extrabold tracking-tight">
          Search<span className="sn-wordmark-accent">Nodes</span>
        </a>
        <Pill tone="gold">For publishers</Pill>
      </div>

      <h1 className="font-heading text-2xl font-extrabold">List Your Website With Us</h1>
      <p className="mt-2 text-sm text-white/60">
        Own a site that takes guest posts or link insertions? Submit it below. Our team reviews
        every submission before it&apos;s added to our inventory — we&apos;ll reach out by email either way.
      </p>

      <VendorForm />
    </div>
  );
}
