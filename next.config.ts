import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // This app is entirely per-user, auth-gated, dynamic data (every page reads
  // the signed-in session and role-filters Sheets data), so static/cached
  // page rendering doesn't apply here — we have our own short-TTL cache in
  // lib/sheets.ts instead.
  cacheComponents: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
