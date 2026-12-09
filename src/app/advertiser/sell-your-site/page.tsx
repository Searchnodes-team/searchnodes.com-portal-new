import AdvertiserShell from "../shell";
import { Pill } from "../ui";
import VendorForm from "./vendor-form";

export default function SellYourSitePage() {
  return (
    <AdvertiserShell>
      <div className="mx-auto max-w-2xl">
        <div className="mb-6 flex items-center justify-between">
          <h1 className="font-heading text-xl font-extrabold">List Your Website With Us</h1>
          <Pill tone="gold">For publishers</Pill>
        </div>
        <p className="-mt-4 mb-6 text-sm text-adv-fg-muted">
          Own a site that takes guest posts or link insertions? Submit it below. Our team reviews
          every submission before it&apos;s added to our inventory — we&apos;ll reach out by email either way.
        </p>

        <VendorForm />
      </div>
    </AdvertiserShell>
  );
}
