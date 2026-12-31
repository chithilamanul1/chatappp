import { getUserConfigAsync } from "@/lib/auth-config";
import { popNotificationsForUser } from "@/lib/notifications";
import { getClientIp, getSessionFromRequest, jsonNoStore, rateLimit, timingSafeEqualString } from "@/lib/security";

export async function GET(request: Request) {
  const ip = getClientIp(request);
  const ipLimit = rateLimit(`notif:poll:ip:${ip}`, { maxAttempts: 30, windowMs: 60 * 1000 });
  if (!ipLimit.allowed) {
    return jsonNoStore({ notifications: [], hasNew: false }, { status: 429 });
  }

  const url = new URL(request.url);
  const requestedUser = url.searchParams.get("userId")?.trim().toLowerCase();
  const providedToken =
    request.headers.get("x-poll-token")?.trim() || url.searchParams.get("token")?.trim() || "";

  const session = getSessionFromRequest(request);
  const configuredToken = process.env.POLL_SECRET?.trim() || "";

  // If POLL_SECRET is configured in env, require either a valid session cookie OR the matching device token
  let authorizedByToken = false;
  if (configuredToken && providedToken) {
    authorizedByToken = timingSafeEqualString(providedToken, configuredToken);
  }
  if (configuredToken && !session && !authorizedByToken) {
    return jsonNoStore({ notifications: [], hasNew: false }, { status: 401 });
  }

  const targetUser = session ? session.uid : requestedUser;
  if (!targetUser) {
    return jsonNoStore({ notifications: [], hasNew: false }, { status: 200 });
  }

  const limit = rateLimit(`notif:poll:${targetUser}`, { maxAttempts: 60, windowMs: 60 * 1000 });
  if (!limit.allowed) {
    return jsonNoStore({ notifications: [], hasNew: false }, { status: 429 });
  }

  const user = await getUserConfigAsync(targetUser);
  if (!user) {
    return jsonNoStore({ notifications: [], hasNew: false }, { status: 200 });
  }

  const notifications = popNotificationsForUser(targetUser);
  return jsonNoStore({
    notifications,
    hasNew: notifications.length > 0,
  });
}
