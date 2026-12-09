"use server";

import { auth } from "@/auth";
import { revalidatePath } from "next/cache";
import {
  createUser,
  deleteUser,
  updateUser,
  usernameTaken,
  getUserById,
} from "@/lib/users";
import type { Role } from "@/lib/types";

const ALL_ROLES: Role[] = ["admin", "sales", "processor", "outreacher", "accountant"];

async function requireAdmin() {
  const session = await auth();
  if (!session?.user || session.user.activeRole !== "admin") {
    throw new Error("Only admins can manage team accounts.");
  }
  return session.user;
}

function parseRoles(formData: FormData): Role[] {
  const roles = formData.getAll("roles").map(String).filter((r): r is Role => ALL_ROLES.includes(r as Role));
  return roles;
}

export async function createUserAction(formData: FormData) {
  await requireAdmin();

  const name = String(formData.get("name") ?? "").trim();
  const username = String(formData.get("username") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const roles = parseRoles(formData);
  const allowRoleSwitch = formData.get("allowRoleSwitch") === "on";
  const salesPersonName = String(formData.get("salesPersonName") ?? "").trim() || undefined;
  const canViewCostPrice = formData.get("canViewCostPrice") === "on";

  if (!name || !username || password.length < 8 || roles.length === 0) {
    return { error: "Fill in name, username, a password of 8+ characters, and at least one role." };
  }
  if (await usernameTaken(username)) {
    return { error: "That username is already taken." };
  }

  await createUser({ name, username, password, roles, allowRoleSwitch, salesPersonName, canViewCostPrice });
  revalidatePath("/admin/users");
  return { ok: true };
}

export async function updateUserAction(userId: string, formData: FormData) {
  await requireAdmin();

  const existing = await getUserById(userId);
  if (!existing) return { error: "Account not found." };

  const name = String(formData.get("name") ?? "").trim();
  const username = String(formData.get("username") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const roles = parseRoles(formData);
  const allowRoleSwitch = formData.get("allowRoleSwitch") === "on";
  const salesPersonName = String(formData.get("salesPersonName") ?? "").trim() || null;
  const canViewCostPrice = formData.get("canViewCostPrice") === "on";
  const active = formData.get("active") === "on";

  if (!name || !username || roles.length === 0) {
    return { error: "Name, username and at least one role are required." };
  }
  if (username.toLowerCase() !== existing.username.toLowerCase() && (await usernameTaken(username, userId))) {
    return { error: "That username is already taken." };
  }

  await updateUser(userId, {
    name,
    username,
    password: password.length >= 8 ? password : undefined,
    roles,
    allowRoleSwitch,
    salesPersonName,
    canViewCostPrice,
    active,
  });
  revalidatePath("/admin/users");
  return { ok: true };
}

export async function deleteUserAction(userId: string) {
  const admin = await requireAdmin();
  if (admin.id === userId) {
    return { error: "You can't delete your own account while signed in as it." };
  }
  await deleteUser(userId);
  revalidatePath("/admin/users");
  return { ok: true };
}
