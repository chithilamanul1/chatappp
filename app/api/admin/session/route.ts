import {
  clearAdminCookie,
  getAdminSessionFromRequest,
  jsonNoStore,
} from "@/lib/security";

export async function GET(request: Request) {
  const session = getAdminSessionFromRequest(request);
  if (!session || !session.admin) {
    return jsonNoStore({ authenticated: false });
  }

  return jsonNoStore({
    authenticated: true,
    username: session.username,
    csrfToken: session.csrf,
  });
}

export async function POST() {
  const res = jsonNoStore({ success: true });
  return clearAdminCookie(res);
}
