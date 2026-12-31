import {
  checkSameOrigin,
  clearAdminCookie,
  getAdminSessionFromRequest,
  jsonNoStore,
  verifyAdminCsrfHeader,
} from "@/lib/security";

export async function POST(request: Request) {
  if (!checkSameOrigin(request)) {
    return jsonNoStore({ error: "Forbidden" }, { status: 403 });
  }

  const admin = getAdminSessionFromRequest(request);
  if (admin && !verifyAdminCsrfHeader(request, admin)) {
    return jsonNoStore({ error: "Invalid request token" }, { status: 403 });
  }

  const res = jsonNoStore({ success: true });
  return clearAdminCookie(res);
}
