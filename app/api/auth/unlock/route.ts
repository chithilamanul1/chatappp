import { getClientSafeProfile, getUserConfig } from "@/lib/auth-config";
import { wipeConversation } from "@/lib/messages-helper";
import { sendServerDiscordAlert } from "@/lib/notifications";
import { rateLimitPersistent, resetRateLimitPersistent } from "@/lib/rate-limit-mongo";
import {
  attachSessionCookie,
  checkSameOrigin,
  clearSessionCookie,
  createSessionToken,
  getClientIp,
  getSessionFromRequest,
  jsonNoStore,
  verifyCsrfHeader,
  verifyPasswordHash,
} from "@/lib/security";

export async function POST(request: Request) {
  if (!checkSameOrigin(request)) {
    return jsonNoStore({ error: "Forbidden" }, { status: 403 });
  }

  const session = getSessionFromRequest(request);
  if (!session || session.stage !== "locked") {
    return jsonNoStore({ error: "Unauthorized" }, { status: 401 });
  }
  if (!verifyCsrfHeader(request, session)) {
    return jsonNoStore({ error: "Invalid request token" }, { status: 403 });
  }

  const limit = await rateLimitPersistent(`unlock:${session.uid}`, {
    maxAttempts: 8,
    windowMs: 15 * 60 * 1000,
    lockoutMs: 15 * 60 * 1000,
  });
  if (!limit.allowed) {
    return jsonNoStore({ error: "Too many attempts" }, { status: 429 });
  }

  const user = getUserConfig(session.uid);
  if (!user) {
    return clearSessionCookie(jsonNoStore({ error: "Unauthorized" }, { status: 401 }));
  }

  let body: { password?: unknown };
  try {
    body = (await request.json()) as { password?: unknown };
  } catch {
    return jsonNoStore({ error: "Invalid request" }, { status: 400 });
  }

  const password = typeof body.password === "string" ? body.password : "";
  if (!password) {
    return jsonNoStore({ error: "Incorrect password" }, { status: 401 });
  }

  // Duress password check
  if (user.duressPasswordHash && verifyPasswordHash(password, user.duressPasswordHash)) {
    await resetRateLimitPersistent(`unlock:${session.uid}`);
    const ip = getClientIp(request);
    try {
      await wipeConversation(user.id, user.partnerId);
    } catch {
      // continue silently
    }
    void sendServerDiscordAlert(
      `🚨 **DURESS CODE ENTERED ON LOCK SCREEN (${user.alertLabel || user.id})! Messages wiped.** (IP: ${ip})`
    );
    const { token, payload } = createSessionToken(user.id, "decoy", session.csrf);
    const res = jsonNoStore({
      stage: "decoy",
      csrfToken: payload.csrf,
      profile: getClientSafeProfile(user),
    });
    return attachSessionCookie(res, token);
  }

  const unlockHash = user.unlockPasswordHash || user.passwordHash;
  const altOk = Array.isArray(user.altPasswordHashes)
    ? user.altPasswordHashes.some((h) => verifyPasswordHash(password, h))
    : false;

  if (!verifyPasswordHash(password, unlockHash) && !altOk) {
    return jsonNoStore({ error: "Incorrect password" }, { status: 401 });
  }

  await resetRateLimitPersistent(`unlock:${session.uid}`);
  const nextStage = user.requiresThemeGate ? "2fa" : "chat";
  const { token, payload } = createSessionToken(user.id, nextStage, session.csrf);
  const res = jsonNoStore({
    stage: nextStage,
    csrfToken: payload.csrf,
    profile: getClientSafeProfile(user),
  });
  return attachSessionCookie(res, token);
}
