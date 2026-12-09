import { auth } from "@/auth";
import { redirect } from "next/navigation";

export default async function RootPage() {
  const session = await auth();
  if (!session?.user?.slug) {
    redirect("/login");
  }
  redirect(`/u/${session.user.slug}`);
}
