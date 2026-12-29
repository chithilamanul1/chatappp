import { getClientSafeProfile, getUserConfig } from "@/lib/auth-config";
import { clearSessionCookie, getSessionFromRequest, jsonNoStore } from "@/lib/security";

export async function GET(request: Request) {
  const session = getSessionFromRequest(request);
  if (!session) {
    return jsonNoStore({ authenticated: false, stage: null });
  }

  const user = getUserConfig(session.uid);
  if (!user) {
    return clearSessionCookie(jsonNoStore({ authenticated: false, stage: null }));
  }

  return jsonNoStore({
    authenticated: true,
    stage: session.stage,
    csrfToken: session.csrf,
    profile: getClientSafeProfile(user),
  });
}
