import { Card, GoldButton, OutlineButton, Pill, Stat } from "./ui";

export default function AdvertiserLandingPage() {
  return (
    <div className="mx-auto max-w-5xl px-6 py-16 sm:py-24">
      <div className="flex items-center justify-between pb-14">
        <span className="font-heading text-xl font-extrabold tracking-tight">
          Search<span className="sn-wordmark-accent">Nodes</span>
        </span>
        <a href="https://searchnodes.com" className="text-sm text-white/50 hover:text-white">
          searchnodes.com ↗
        </a>
      </div>

      <div className="text-center">
        <Pill>Verified publisher network · DR20–DR85+</Pill>
        <h1 className="font-heading mt-6 text-4xl font-extrabold leading-tight sm:text-5xl">
          Place Your Link Building Order
          <br />
          <span className="text-brand-400">Directly From Our Inventory</span>
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-base text-white/60">
          Browse real, vetted publisher sites with verified DA, DR and organic traffic — pick the
          ones that fit your niche and budget, tell us your target page and anchor text, and our
          team takes it from there.
        </p>

        <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
          <GoldButton href="/advertiser/order" className="px-8 py-3.5 text-base">
            Visit Our Inventory →
          </GoldButton>
          <OutlineButton href="https://searchnodes.com" className="px-8 py-3.5 text-base">
            Learn About SearchNodes
          </OutlineButton>
        </div>
      </div>

      <div className="mt-16 grid grid-cols-2 gap-6 sm:grid-cols-4">
        <Stat value="100+" label="Clients worldwide" />
        <Stat value="20k+" label="Links built" />
        <Stat value="DR60+" label="Avg link quality" />
        <Stat value="94%" label="Retention rate" />
      </div>

      <Card className="mt-16 flex flex-col items-start gap-6 p-8 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-heading text-lg font-bold">Not sure where to start?</h2>
          <p className="mt-1 text-sm text-white/60">
            Browse the inventory, pick a few sites you like, and send us your requirements —
            there&apos;s no payment and no commitment at this stage. Our team will follow up directly.
          </p>
        </div>
        <GoldButton href="/advertiser/order" className="shrink-0">
          Browse Inventory
        </GoldButton>
      </Card>

      <p className="mt-10 text-center text-xs text-white/30">
        © {new Date().getFullYear()} SearchNodes. White hat link building agency. Own a site?{" "}
        <a href="/advertiser/sell-your-site" className="text-white/50 underline hover:text-white">
          List it with us
        </a>
        .
      </p>
    </div>
  );
}
