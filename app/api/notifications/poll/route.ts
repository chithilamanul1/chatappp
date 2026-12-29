import { getUserConfig } from "@/lib/auth-config";
import { popNotificationsForUser } from "@/lib/notifications";
import { getSessionFromRequest, jsonNoStore, rateLimit } from "@/lib/security";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const requestedUser = url.searchParams.get("userId")?.trim().toLowerCase();

  // Either session-based or device-polling based
  const session = getSessionFromRequest(request);
  const targetUser = requestedUser || session?.uid;

  if (!targetUser || (targetUser !== "i" && targetUser !== "c" && targetUser !== "user2")) {
    return jsonNoStore({ notifications: [] }, { status: 200 });
  }

  const limit = rateLimit(`notif:poll:${targetUser}`, { maxAttempts: 120, windowMs: 60 * 1000 });
  if (!limit.allowed) {
    return jsonNoStore({ notifications: [] }, { status: 429 });
  }

  const user = getUserConfig(targetUser);
  if (!user) {
    return jsonNoStore({ notifications: [] }, { status: 200 });
  }

  const notifications = popNotificationsForUser(targetUser);
  return jsonNoStore({
    notifications,
    hasNew: notifications.length > 0,
  });
}
