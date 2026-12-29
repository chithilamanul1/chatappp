import { getUserConfig } from "@/lib/auth-config";
import { getPushSubscriptionsCollection } from "@/lib/mongodb";
import {
  checkSameOrigin,
  getSessionFromRequest,
  isAllowedPushEndpoint,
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

  const limit = rateLimit(`push:sub:${user.id}`, { maxAttempts: 10, windowMs: 10 * 60 * 1000 });
  if (!limit.allowed) {
    return jsonNoStore({ error: "Rate limit exceeded" }, { status: 429 });
  }

  let body: { subscription?: unknown };
  try {
    body = (await request.json()) as { subscription?: unknown };
  } catch {
    return jsonNoStore({ error: "Invalid request" }, { status: 400 });
  }

  const sub = body.subscription as
    | { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } }
    | undefined;

  if (
    !sub ||
    typeof sub.endpoint !== "string" ||
    !isAllowedPushEndpoint(sub.endpoint) ||
    !sub.keys ||
    typeof sub.keys.p256dh !== "string" ||
    typeof sub.keys.auth !== "string"
  ) {
    return jsonNoStore({ error: "Invalid push subscription" }, { status: 400 });
  }

  const sanitizedSubscription = {
    endpoint: sub.endpoint,
    keys: {
      p256dh: sub.keys.p256dh,
      auth: sub.keys.auth,
    },
  };

  try {
    const col = await getPushSubscriptionsCollection();
    await col.deleteMany({ user_id: user.id });
    await col.insertOne({
      user_id: user.id,
      subscription: sanitizedSubscription,
      created_at: new Date(),
    });
    return jsonNoStore({ success: true });
  } catch {
    return jsonNoStore({ error: "Service unavailable" }, { status: 503 });
  }
}
