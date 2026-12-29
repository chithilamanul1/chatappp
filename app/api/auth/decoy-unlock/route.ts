import { getClientSafeProfile, getUserConfig } from "@/lib/auth-config";
import { rateLimitPersistent } from "@/lib/rate-limit-mongo";
import {
  attachSessionCookie,
  checkSameOrigin,
  clearSessionCookie,
  createSessionToken,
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
  if (!session || session.stage !== "decoy") {
    return jsonNoStore({ error: "Unauthorized" }, { status: 401 });
  }
  if (!verifyCsrfHeader(request, session)) {
    return jsonNoStore({ error: "Invalid request token" }, { status: 403 });
  }

  const limit = await rateLimitPersistent(`decoy:${session.uid}`, {
    maxAttempts: 6,
    windowMs: 15 * 60 * 1000,
    lockoutMs: 15 * 60 * 1000,
  });
  if (!limit.allowed) {
    return jsonNoStore({ unlocked: false }, { status: 429 });
  }

  const user = getUserConfig(session.uid);
  if (!user) {
    return clearSessionCookie(jsonNoStore({ error: "Unauthorized" }, { status: 401 }));
  }

  let body: { code?: unknown };
  try {
    body = (await request.json()) as { code?: unknown };
  } catch {
    return jsonNoStore({ unlocked: false }, { status: 400 });
  }

  const code = typeof body.code === "string" ? body.code.trim() : "";
  if (!code || !user.decoyUnlockHash || !verifyPasswordHash(code, user.decoyUnlockHash)) {
    return jsonNoStore({ unlocked: false });
  }

  const { token, payload } = createSessionToken(user.id, "chat", session.csrf);
  const res = jsonNoStore({
    unlocked: true,
    stage: "chat",
    csrfToken: payload.csrf,
    profile: getClientSafeProfile(user),
  });
  return attachSessionCookie(res, token);
}
