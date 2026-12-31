import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import AdminDashboard from "@/components/AdminDashboard";
import { getAdminCookieName, verifyAdminSessionToken } from "@/lib/security";

export const dynamic = "force-dynamic";

export default async function AdminPanelPage() {
  const cookieStore = await cookies();
  const session = verifyAdminSessionToken(cookieStore.get(getAdminCookieName())?.value);
  if (!session || !session.admin) {
    notFound();
  }
  return <AdminDashboard adminUser={session.username} csrfToken={session.csrf} />;
}
