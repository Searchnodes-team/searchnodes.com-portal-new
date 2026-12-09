import { auth } from "@/auth";
import { NextResponse } from "next/server";

// The client-facing catalog is served from advertiser.searchnodes.com, from
// this same Next.js app/deployment. We rewrite that host's requests onto the
// /advertiser/* route group (see src/app/advertiser), so visiting
// advertiser.searchnodes.com/order actually renders src/app/advertiser/order.
// /advertiser/* is also reachable directly on the main host (handy for local
// testing before the subdomain's DNS/Vercel alias is set up) — both are
// public, no team login required.
const ADVERTISER_HOST_PREFIX = "advertiser.";

// Protects every page except /login, NextAuth's own routes, and the public
// client-facing catalog under /advertiser.
// This is a server-side gate: unauthenticated or non-allow-listed users
// never receive page HTML/data, they're redirected before anything renders.
export default auth((req) => {
  const { pathname } = req.nextUrl;
  const host = req.headers.get("host") ?? "";

  if (host.startsWith(ADVERTISER_HOST_PREFIX) && !pathname.startsWith("/advertiser")) {
    const url = req.nextUrl.clone();
    url.pathname = `/advertiser${pathname === "/" ? "" : pathname}`;
    return NextResponse.rewrite(url);
  }

  const isPublic =
    pathname.startsWith("/login") ||
    pathname.startsWith("/setup") ||
    pathname.startsWith("/api/auth") ||
    pathname.startsWith("/advertiser");

  if (isPublic) return NextResponse.next();

  if (!req.auth) {
    const loginUrl = new URL("/login", req.nextUrl.origin);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
});

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
