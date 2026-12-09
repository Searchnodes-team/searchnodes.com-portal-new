import type { DefaultSession } from "next-auth";
import type { Role } from "@/lib/types";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      slug: string;
      roles: Role[];
      /** Which role's view they're currently in (relevant when roles.length > 1). */
      activeRole: Role;
      allowRoleSwitch: boolean;
      salesPersonName?: string;
      /** Sales accounts only: whether this specific person can see cost price. */
      canViewCostPrice: boolean;
    } & DefaultSession["user"];
  }

  interface User {
    id: string;
    slug: string;
    roles: Role[];
    allowRoleSwitch: boolean;
    salesPersonName?: string | null;
    canViewCostPrice: boolean;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    userId?: string;
    slug?: string;
    roles?: Role[];
    activeRole?: Role;
    allowRoleSwitch?: boolean;
    salesPersonName?: string;
    canViewCostPrice?: boolean;
  }
}
