"use server";

import { auth } from "@/auth";
import { sql, ensureSchema } from "@/lib/db";
import { revalidatePath } from "next/cache";

export type VendorSubmissionStatus = "Pending" | "Approved" | "Rejected";

export interface VendorSubmission {
  id: string;
  domain: string;
  niche: string;
  country: string;
  da: number;
  dr: number;
  traffic: number;
  askingPrice: number;
  turnaroundDays: number;
  contactName: string;
  contactEmail: string;
  notes: string;
  status: VendorSubmissionStatus;
  reviewedBy: string | null;
  createdAt: string;
}

interface VendorSubmissionRow {
  id: string;
  domain: string;
  niche: string;
  country: string;
  da: number;
  dr: number;
  traffic: number;
  asking_price: string;
  turnaround_days: number;
  contact_name: string;
  contact_email: string;
  notes: string;
  status: string;
  reviewed_by: string | null;
  created_at: string;
}

function rowToSubmission(r: VendorSubmissionRow): VendorSubmission {
  return {
    id: r.id,
    domain: r.domain,
    niche: r.niche,
    country: r.country,
    da: r.da,
    dr: r.dr,
    traffic: r.traffic,
    askingPrice: Number(r.asking_price),
    turnaroundDays: r.turnaround_days,
    contactName: r.contact_name,
    contactEmail: r.contact_email,
    notes: r.notes,
    status: r.status as VendorSubmissionStatus,
    reviewedBy: r.reviewed_by,
    createdAt: r.created_at,
  };
}

export interface SubmitVendorSiteInput {
  domain: string;
  niche: string;
  country: string;
  da: number;
  dr: number;
  traffic: number;
  askingPrice: number;
  turnaroundDays: number;
  contactName: string;
  contactEmail: string;
  notes: string;
}

function cleanDomain(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .replace(/\/.*$/, "");
}

/** Public — a publisher submitting their own site, no login required. */
export async function submitVendorSiteAction(
  input: SubmitVendorSiteInput
): Promise<{ ok: boolean; error?: string }> {
  try {
    await ensureSchema();
    const domain = cleanDomain(input.domain);
    if (!domain || !domain.includes(".")) {
      return { ok: false, error: "Enter a valid website domain (e.g. example.com)." };
    }
    if (!input.contactName.trim() || !input.contactEmail.trim()) {
      return { ok: false, error: "Name and email are required." };
    }
    await sql`
      INSERT INTO vendor_submissions
        (domain, niche, country, da, dr, traffic, asking_price, turnaround_days, contact_name, contact_email, notes)
      VALUES (
        ${domain}, ${input.niche.trim()}, ${input.country.trim()},
        ${input.da || 0}, ${input.dr || 0}, ${input.traffic || 0},
        ${input.askingPrice || 0}, ${input.turnaroundDays || 5},
        ${input.contactName.trim()}, ${input.contactEmail.trim()}, ${input.notes.trim()}
      )
    `;
    revalidatePath("/admin/vendor-submissions");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Could not submit your site." };
  }
}

async function requireAdmin() {
  const session = await auth();
  if (!session?.user || session.user.activeRole !== "admin") {
    throw new Error("Only an admin can do that.");
  }
  return session.user;
}

/** Admin-only: every submission, newest first. */
export async function getVendorSubmissions(): Promise<VendorSubmission[]> {
  await ensureSchema();
  const rows = (await sql`
    SELECT * FROM vendor_submissions ORDER BY created_at DESC
  `) as unknown as VendorSubmissionRow[];
  return rows.map(rowToSubmission);
}

/** Approves a submission and adds it to the live client-catalog inventory. */
export async function approveVendorSubmissionAction(
  id: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const user = await requireAdmin();
    const [row] = (await sql`
      SELECT * FROM vendor_submissions WHERE id = ${id}
    `) as unknown as VendorSubmissionRow[];
    if (!row) return { ok: false, error: "Submission not found." };

    await sql`
      INSERT INTO catalog_sites (domain, niche, country, da, dr, traffic, price, turnaround_days)
      VALUES (${row.domain}, ${row.niche}, ${row.country}, ${row.da}, ${row.dr}, ${row.traffic}, ${row.asking_price}, ${row.turnaround_days})
    `;
    await sql`
      UPDATE vendor_submissions
      SET status = 'Approved', reviewed_by = ${user.name ?? "Admin"}, updated_at = now()
      WHERE id = ${id}
    `;
    revalidatePath("/admin/vendor-submissions");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Could not approve this site." };
  }
}

export async function rejectVendorSubmissionAction(
  id: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const user = await requireAdmin();
    await sql`
      UPDATE vendor_submissions
      SET status = 'Rejected', reviewed_by = ${user.name ?? "Admin"}, updated_at = now()
      WHERE id = ${id}
    `;
    revalidatePath("/admin/vendor-submissions");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Could not reject this site." };
  }
}
