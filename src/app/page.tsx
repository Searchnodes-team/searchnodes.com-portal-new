import { auth } from "@/auth";
import { getAllowlistEntry } from "@/lib/allowlist";
import { redirect } from "next/navigation";

export default async function RootPage() {
  const session = await auth();
  if (!session?.user?.email) {
    redirect("/login");
  }
  const entry = getAllowlistEntry(session.user.email);
  if (!entry) {
    redirect("/login");
  }

  switch (entry.role) {
    case "admin":
      redirect("/dashboard");
    case "sales":
      redirect("/sales");
    case "processor":
      redirect("/processor");
    default:
      redirect("/login");
  }
}
