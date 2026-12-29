import { clearAdminCookie, jsonNoStore } from "@/lib/security";

export async function POST() {
  const res = jsonNoStore({ success: true });
  return clearAdminCookie(res);
}
