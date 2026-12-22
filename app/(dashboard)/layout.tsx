import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import AppShell from "@/components/shell/AppShell";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session?.user?.id) redirect("/login");
  return <AppShell session={session}>{children}</AppShell>;
}
