import type { AllowlistEntry, Role } from "./types";

/**
 * Server-side allow-list: email -> role (+ sales person name where relevant).
 *
 * This is the ONLY place that decides who gets in and what they can see.
 * Checked on every request server-side (never just hidden in the UI).
 *
 * PLACEHOLDER DATA — replace with Ahmad's real list once provided, either by
 * editing this file directly or (recommended once it grows) moving it to an
 * env var / small JSON file that isn't committed with real emails if this
 * repo is ever made less private.
 */
const ALLOWLIST: AllowlistEntry[] = [
  { email: "ahmad@searchnodes.com", role: "admin" },
  { email: "amna@searchnodes.com", role: "sales", salesPersonName: "Amna" },
  { email: "ali@searchnodes.com", role: "processor" },
  { email: "inaam@searchnodes.com", role: "processor" },
];

export function getAllowlistEntry(email: string | null | undefined): AllowlistEntry | null {
  if (!email) return null;
  const normalized = email.trim().toLowerCase();
  return ALLOWLIST.find((e) => e.email.toLowerCase() === normalized) ?? null;
}

export function isAllowed(email: string | null | undefined): boolean {
  return getAllowlistEntry(email) !== null;
}

export function getRole(email: string | null | undefined): Role | null {
  return getAllowlistEntry(email)?.role ?? null;
}
