import { getUserConfig } from "@/lib/auth-config";
import { wipeConversation } from "@/lib/messages-helper";
import {
  checkSameOrigin,
  clearSessionCookie,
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
    return clearSessionCookie(jsonNoStore({ success: true }));
  }
  if (!verifyCsrfHeader(request, session)) {
    return jsonNoStore({ error: "Invalid request token" }, { status: 403 });
  }

  const user = getUserConfig(session.uid);
  if (user && session.stage === "chat") {
    try {
      await wipeConversation(user.id, user.partnerId);
    } catch {
      // Proceed to clear session even if DB wipe fails
    }
  }

  return clearSessionCookie(jsonNoStore({ success: true }));
}
