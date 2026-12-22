import { PrimaryButton } from "./ui";

export default function AdvertiserNotFound() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-6 py-24 text-center">
      <h1 className="font-heading text-2xl font-extrabold">We couldn&apos;t find that request</h1>
      <p className="mt-2 text-sm text-white/50">
        The link may be mistyped, or the request may no longer exist. If you have the original
        confirmation email, check the link there.
      </p>
      <PrimaryButton href="/advertiser" className="mt-6">
        Back to SearchNodes
      </PrimaryButton>
    </div>
  );
}
