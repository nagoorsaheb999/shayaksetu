import { DashboardClient } from "@/components/dashboard/DashboardClient";
import { isAdminAuthenticated } from "@/lib/security/adminAuth";

export default async function DashboardPage() {
  const authed = await isAdminAuthenticated();
  return <DashboardClient initiallyAuthenticated={authed} />;
}
