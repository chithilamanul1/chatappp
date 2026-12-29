import { getUserConfig } from "@/lib/auth-config";
import {
  attachSessionCookie,
  checkSameOrigin,
  clearSessionCookie,
  createSessionToken,
  getSessionFromRequest,
  jsonNoStore,
  verifyCsrfHeader,
} from "@/lib/security";

export async function POST(request: Request) {
  if (!checkSameOrigin(request)) {
    return jsonNoStore({ error: "Forbidden" }, { status: 403 });
  }

  const session = getSessionFromRequest(request);
  if (!session) {
    return jsonNoStore({ error: "Unauthorized" }, { status: 401 });
  }
  if (!verifyCsrfHeader(request, session)) {
    return jsonNoStore({ error: "Invalid request token" }, { status: 403 });
  }

  const user = getUserConfig(session.uid);
  if (!user) {
    return clearSessionCookie(jsonNoStore({ error: "Unauthorized" }, { status: 401 }));
  }

  if (!user.lockOnHide) {
    return jsonNoStore({ stage: session.stage });
  }

  const { token, payload } = createSessionToken(user.id, "locked", session.csrf);
  const res = jsonNoStore({ stage: "locked", csrfToken: payload.csrf });
  return attachSessionCookie(res, token);
}
