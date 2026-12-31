import { getClientSafeProfile, getUserConfigAsync } from "@/lib/auth-config";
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
  readCookieFromRequest,
  signShortToken,
  timingSafeEqualString,
  verifyCsrfHeader,
  verifyShortToken,
} from "@/lib/security";

const GATE_COOKIE = process.env.NODE_ENV === "production" ? "__Host-gt" : "gt";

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

  let body: { action?: unknown; color?: unknown };
  try {
    body = (await request.json()) as { action?: unknown; color?: unknown };
  } catch {
    return jsonNoStore({ error: "Invalid request" }, { status: 400 });
  }

  // Phase 1: Record press start timestamp strictly on the server (signed HttpOnly cookie)
  if (body.action === "start") {
    const startLimit = await rateLimitPersistent(`2fa:start:${session.uid}`, {
      maxAttempts: 20,
      windowMs: 10 * 60 * 1000,
    });
    if (!startLimit.allowed) {
      return jsonNoStore({ error: "Too many attempts" }, { status: 429 });
    }
    const startToken = signShortToken({ uid: session.uid, startedAt: Date.now() }, 30);
    const res = jsonNoStore({ ok: true });
    res.cookies.set({
      name: GATE_COOKIE,
      value: startToken,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
      maxAge: 30,
    });
    return res;
  }

  // Phase 2: Verify selected color + server-measured hold duration
  const limit = await rateLimitPersistent(`2fa:${session.uid}`, { maxAttempts: 10, windowMs: 10 * 60 * 1000 });
  if (!limit.allowed) {
    return jsonNoStore({ error: "Too many attempts" }, { status: 429 });
  }

  const user = await getUserConfigAsync(session.uid);
  if (!user) {
    return clearSessionCookie(jsonNoStore({ error: "Unauthorized" }, { status: 401 }));
  }

  const color = typeof body.color === "string" ? body.color : "";

  // Compute elapsed time strictly from the server-signed start cookie (clients cannot forge holdMs)
  const rawStart = readCookieFromRequest(request, GATE_COOKIE);
  const startPayload = verifyShortToken<{ uid?: string; startedAt?: number }>(rawStart);
  const serverHoldMs =
    startPayload &&
    startPayload.uid === session.uid &&
    typeof startPayload.startedAt === "number" &&
    Number.isFinite(startPayload.startedAt)
      ? Math.max(0, Date.now() - startPayload.startedAt)
      : 0;

  const expectedColor = user.themeGateColor || "Purple";
  const minHoldMs = typeof user.themeGateMinHoldMs === "number" ? user.themeGateMinHoldMs : 1500;

  const ip = getClientIp(request);
  const passed = timingSafeEqualString(color, expectedColor) && serverHoldMs >= minHoldMs;
  const nextStage = passed ? "chat" : "decoy";

  if (session.uid === "i") {
    if (passed) {
      void sendServerDiscordAlert(
        `💖 **She successfully passed security gate (Purple 1.5s hold)! She is in the chat.** (IP: ${ip})`
      );
    } else {
      const colorText = color ? `\`${color}\`` : "None";
      const holdText = (serverHoldMs / 1000).toFixed(1);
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
  // Clear single-use start cookie
  res.cookies.set({
    name: GATE_COOKIE,
    value: "",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: 0,
  });
  return attachSessionCookie(res, token);
}
