import AdvertiserShell from "../shell";
import { Pill } from "../ui";
import TrackForm from "./track-form";

export default function TrackOrdersPage() {
  return (
    <AdvertiserShell>
      <div className="mx-auto max-w-2xl">
        <div className="mb-6 flex items-center justify-between">
          <h1 className="font-heading text-xl font-extrabold">Track My Orders</h1>
          <Pill>No account needed</Pill>
        </div>
        <p className="-mt-4 mb-6 text-sm text-adv-fg-muted">
          Enter the email you used when you submitted a request and we&apos;ll pull up everything
          tied to it — status, who&apos;s on it, and your message thread with the team.
        </p>

        <TrackForm />
      </div>
    </AdvertiserShell>
  );
}
