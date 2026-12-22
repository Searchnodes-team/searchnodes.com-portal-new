import { GoldButton } from "./ui";

export default function AdvertiserNotFound() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-6 py-24 text-center">
      <h1 className="font-heading text-2xl font-bold text-adv-fg">We couldn&apos;t find that request</h1>
      <p className="mt-2 text-sm text-adv-fg-muted">
        The link may be mistyped, or the request may no longer exist. If you have the original
        confirmation email, check the link there.
      </p>
      <GoldButton href="/advertiser" className="mt-6">
        Back to SearchNodes
      </GoldButton>
    </div>
  );
}
