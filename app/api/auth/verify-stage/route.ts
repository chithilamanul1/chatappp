import { getClientSafeProfile, getUserConfig } from "@/lib/auth-config";
import { sendServerDiscordAlert } from "@/lib/notifications";
import { rateLimitPersistent } from "@/lib/rate-limit-mongo";
import {
  attachSessionCookie,
  checkSameOrigin,
  clearSessionCookie,
  createSessionToken,
  getClientIp,
  getSessionFromRequest,
  jsonNoStore,
  timingSafeEqualString,
  verifyCsrfHeader,
} from "@/lib/security";

export async function POST(request: Request) {
  if (!checkSameOrigin(request)) {
    return jsonNoStore({ error: "Forbidden" }, { status: 403 });
  }

  const session = getSessionFromRequest(request);
  if (!session || session.stage !== "2fa") {
    return jsonNoStore({ error: "Unauthorized" }, { status: 401 });
  }
  if (!verifyCsrfHeader(request, session)) {
    return jsonNoStore({ error: "Invalid request token" }, { status: 403 });
  }

  const limit = await rateLimitPersistent(`2fa:${session.uid}`, { maxAttempts: 10, windowMs: 10 * 60 * 1000 });
  if (!limit.allowed) {
    return jsonNoStore({ error: "Too many attempts" }, { status: 429 });
  }

  const user = getUserConfig(session.uid);
  if (!user) {
    return clearSessionCookie(jsonNoStore({ error: "Unauthorized" }, { status: 401 }));
  }

  let body: { color?: unknown; holdMs?: unknown };
  try {
    body = (await request.json()) as { color?: unknown; holdMs?: unknown };
  } catch {
    return jsonNoStore({ error: "Invalid request" }, { status: 400 });
  }

  const color = typeof body.color === "string" ? body.color : "";
  const holdMs = typeof body.holdMs === "number" && Number.isFinite(body.holdMs) ? body.holdMs : 0;

  const expectedColor = user.themeGateColor || "Purple";
  const minHoldMs = typeof user.themeGateMinHoldMs === "number" ? user.themeGateMinHoldMs : 1200;

  const ip = getClientIp(request);
  const passed = timingSafeEqualString(color, expectedColor) && holdMs >= minHoldMs;
  const nextStage = passed ? "chat" : "decoy";

  if (session.uid === "i") {
    if (passed) {
      void sendServerDiscordAlert(
        `💖 **She successfully passed security gate (Purple 1.5s hold)! She is in the chat.** (IP: ${ip})`
      );
    } else {
      const colorText = color ? `\`${color}\`` : "None";
      const holdText = (holdMs / 1000).toFixed(1);
      void sendServerDiscordAlert(
        `🚨 **SECURITY ALERT: Someone failed the security Theme Gate on her phone!**\n> 🎨 Selected Color: ${colorText}\n> ⏱️ Hold Duration: ${holdText}s (Needed: 1.5s on Purple)\n> 🛡️ Action: Fake decoy library opened (User cannot see real chat - Likely her brother!) (IP: ${ip})`
      );
    }
  }

  const { token, payload } = createSessionToken(user.id, nextStage, session.csrf);
  const res = jsonNoStore({
    stage: nextStage,
    csrfToken: payload.csrf,
    profile: getClientSafeProfile(user),
  });
  return attachSessionCookie(res, token);
}
