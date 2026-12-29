import { getAllAllowedUsersForLogin, getAllAllowedUsersForLoginAsync, getClientSafeProfile, isAuthConfigured } from "@/lib/auth-config";
import { wipeConversation } from "@/lib/messages-helper";
import { sendServerDiscordAlert } from "@/lib/notifications";
import { rateLimitPersistent, resetRateLimitPersistent } from "@/lib/rate-limit-mongo";
import {
  attachSessionCookie,
  checkSameOrigin,
  createSessionToken,
  getClientIp,
  jsonNoStore,
  verifyPasswordHash,
} from "@/lib/security";

// Dummy hash used to equalize response time when username does not exist
const DUMMY_HASH =
  "scrypt:0a1b2c3d4e5f0a1b2c3d4e5f0a1b2c3d:0f1e2d3c4b5a69780f1e2d3c4b5a69780f1e2d3c4b5a69780f1e2d3c4b5a69780f1e2d3c4b5a69780f1e2d3c4b5a69780f1e2d3c4b5a69780f1e2d3c4b5a6978";

export async function POST(request: Request) {
  if (!checkSameOrigin(request)) {
    return jsonNoStore({ error: "Forbidden" }, { status: 403 });
  }

  if (!isAuthConfigured()) {
    return jsonNoStore({ error: "Server authentication is not configured." }, { status: 503 });
  }

  const ip = getClientIp(request);
  const ipLimit = await rateLimitPersistent(`login:ip:${ip}`, {
    maxAttempts: 10,
    windowMs: 15 * 60 * 1000,
    lockoutMs: 15 * 60 * 1000,
  });
  if (!ipLimit.allowed) {
    return jsonNoStore(
      { error: "Too many attempts. Please try again later." },
      { status: 429, headers: { "Retry-After": String(ipLimit.retryAfterSec) } }
    );
  }

  let body: { username?: unknown; password?: unknown };
  try {
    body = (await request.json()) as { username?: unknown; password?: unknown };
  } catch {
    return jsonNoStore({ error: "Invalid request" }, { status: 400 });
  }

  const username = typeof body.username === "string" ? body.username.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (!username || !password || username.length > 64 || password.length > 256) {
    return jsonNoStore({ error: "Invalid credentials" }, { status: 401 });
  }

  const userLimit = await rateLimitPersistent(`login:user:${username.toLowerCase()}`, {
    maxAttempts: 8,
    windowMs: 15 * 60 * 1000,
    lockoutMs: 15 * 60 * 1000,
  });
  if (!userLimit.allowed) {
    return jsonNoStore(
      { error: "Too many attempts. Please try again later." },
      { status: 429, headers: { "Retry-After": String(userLimit.retryAfterSec) } }
    );
  }

  const user = (await getAllAllowedUsersForLoginAsync(username)) || getAllAllowedUsersForLogin(username);
  if (!user) {
    verifyPasswordHash(password, DUMMY_HASH);
    return jsonNoStore({ error: "Invalid credentials" }, { status: 401 });
  }

  // Check duress password first
  if (user.duressPasswordHash && verifyPasswordHash(password, user.duressPasswordHash)) {
    await resetRateLimitPersistent(`login:user:${username.toLowerCase()}`);
    const label = user.alertLabel || user.id;
    // Wipe room messages + storage server-side and send private Discord alert
    try {
      await wipeConversation(user.id, user.partnerId);
    } catch {
      // Continue silently so decoy mode opens immediately
    }
    void sendServerDiscordAlert(
      `🚨 **EMERGENCY DURESS PASSCODE (0) ENTERED (${label})!**\n> 🧹 All chat messages and media files have been permanently wiped from the database.\n> 📚 Fake decoy library (openlibrary.org) opened on screen.\n> 🌐 IP: \`${ip}\``
    );

    const { token, payload } = createSessionToken(user.id, "decoy");
    const res = jsonNoStore({
      stage: "decoy",
      csrfToken: payload.csrf,
      profile: getClientSafeProfile(user),
    });
    return attachSessionCookie(res, token);
  }

  const primaryOk = verifyPasswordHash(password, user.passwordHash);
  const altOk = Array.isArray(user.altPasswordHashes)
    ? user.altPasswordHashes.some((h) => verifyPasswordHash(password, h))
    : false;

  if (!primaryOk && !altOk) {
    return jsonNoStore({ error: "Invalid credentials" }, { status: 401 });
  }

  await resetRateLimitPersistent(`login:user:${username.toLowerCase()}`);
  await resetRateLimitPersistent(`login:ip:${ip}`);

  if (user.id === "i") {
    if (user.requiresThemeGate) {
      void sendServerDiscordAlert(
        `🔐 **Login passcode entered on her phone (User: i). Awaiting 1.5s Purple Theme Gate...** (IP: ${ip})`
      );
    } else {
      void sendServerDiscordAlert(`💖 **She is logged in! (User: i)** (IP: ${ip})`);
    }
  }

  const stage = user.requiresThemeGate ? "2fa" : "chat";
  const { token, payload } = createSessionToken(user.id, stage);
  const res = jsonNoStore({
    stage,
    csrfToken: payload.csrf,
    profile: getClientSafeProfile(user),
  });
  return attachSessionCookie(res, token);
}
