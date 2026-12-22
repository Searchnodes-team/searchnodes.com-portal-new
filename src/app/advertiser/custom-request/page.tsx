import AdvertiserShell from "../shell";
import { Pill } from "../ui";
import CustomRequestForm from "./custom-request-form";

export default function CustomRequestPage() {
  return (
    <AdvertiserShell>
      <div className="mx-auto max-w-2xl">
        <div className="mb-6 flex items-center justify-between">
          <h1 className="font-heading text-xl font-extrabold">Request a Custom Shortlist</h1>
          <Pill tone="gold">24h turnaround</Pill>
        </div>
        <p className="-mt-4 mb-6 text-sm text-adv-fg-muted">
          Don&apos;t see the right fit in the marketplace? Tell us your target page, budget, and
          keywords, and our team will put together a hand-picked shortlist of publishers for you.
        </p>

        <CustomRequestForm />
      </div>
    </AdvertiserShell>
  );
}
