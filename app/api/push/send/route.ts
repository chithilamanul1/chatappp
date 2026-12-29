import { getUserConfig } from "@/lib/auth-config";
import { sendServerPushToPartner } from "@/lib/notifications";
import {
  checkSameOrigin,
  getSessionFromRequest,
  jsonNoStore,
  rateLimit,
  verifyCsrfHeader,
} from "@/lib/security";

export async function POST(request: Request) {
  if (!checkSameOrigin(request)) {
    return jsonNoStore({ error: "Forbidden" }, { status: 403 });
  }

  const session = getSessionFromRequest(request);
  if (!session || session.stage !== "chat") {
    return jsonNoStore({ error: "Unauthorized" }, { status: 401 });
  }
  if (!verifyCsrfHeader(request, session)) {
    return jsonNoStore({ error: "Invalid request token" }, { status: 403 });
  }

  const user = getUserConfig(session.uid);
  if (!user) {
    return jsonNoStore({ error: "Unauthorized" }, { status: 401 });
  }

  // Strictly throttled to 1 online notification per minute per user
  const limit = rateLimit(`push:online:${user.id}`, { maxAttempts: 1, windowMs: 60 * 1000 });
  if (!limit.allowed) {
    return jsonNoStore({ success: true, throttled: true });
  }

  // Target partner, title, and body are always derived server-side
  await sendServerPushToPartner(user.id, "online");
  return jsonNoStore({ success: true });
}
