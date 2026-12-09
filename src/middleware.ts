import { auth } from "@/auth";
import { NextResponse } from "next/server";

// Protects every page except /login and the NextAuth API routes.
// This is a server-side gate: unauthenticated or non-allow-listed users
// never receive page HTML/data, they're redirected before anything renders.
export default auth((req) => {
  const { pathname } = req.nextUrl;
  const isPublic =
    pathname.startsWith("/login") ||
    pathname.startsWith("/setup") ||
    pathname.startsWith("/api/auth");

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
