import { getUserConfig } from "@/lib/auth-config";
import { getClientNotificationNotice, sendServerDiscordAlert, sendServerPushToPartner } from "@/lib/notifications";
import {
  checkSameOrigin,
  getClientIp,
  getSessionFromRequest,
  jsonNoStore,
  rateLimit,
  verifyCsrfHeader,
} from "@/lib/security";
import { consumeSignals, getPartnerPresence, updatePresence } from "@/lib/signal-store";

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

  const limit = rateLimit(`presence:${user.id}`, { maxAttempts: 120, windowMs: 60 * 1000 });
  if (!limit.allowed) {
    return jsonNoStore({ error: "Rate limit exceeded" }, { status: 429 });
  }

  let isTyping: boolean | undefined;
  try {
    const body = (await request.json()) as { isTyping?: unknown };
    if (typeof body.isTyping === "boolean") {
      isTyping = body.isTyping;
    }
  } catch {
    // Allow empty heartbeat body
  }

  const ip = getClientIp(request);

  try {
    const { cameOnline, shouldSendDiscordAlert } = await updatePresence(user.room, user.id, { ip, isTyping });

    if (cameOnline) {
      void sendServerPushToPartner(user.id, "online");
      if (user.id === "i") {
        void sendServerDiscordAlert(
          `💖 **She just came online! (User: i)** (IP: ${ip})`
        );
      }
    }

    if (shouldSendDiscordAlert && user.alertOnOnline && user.id !== "i") {
      void sendServerDiscordAlert(
        `🚨 **${user.alertLabel || "User"} just came online!** (IP: ${ip})`
      );
    }

    const [partner, signals] = await Promise.all([
      getPartnerPresence(user.room, user.partnerId),
      consumeSignals(user.room, user.id),
    ]);

    return jsonNoStore({
      partner: {
        online: partner.online,
        typing: partner.typing,
        ip: user.canSeePartnerMeta ? partner.ip : null,
      },
      notice: getClientNotificationNotice(),
      signals,
    });
  } catch {
    return jsonNoStore({ error: "Service unavailable" }, { status: 503 });
  }
}
