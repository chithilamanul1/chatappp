import { getUserConfigAsync } from "@/lib/auth-config";
import { rateLimitPersistent, resetRateLimitPersistent } from "@/lib/rate-limit-mongo";
import {
  attachAdminCookie,
  checkSameOrigin,
  createAdminSessionToken,
  getClientIp,
  jsonNoStore,
  timingSafeEqualString,
  verifyPasswordHash,
} from "@/lib/security";

// Dummy hash used to equalize response time on unknown accounts
const DUMMY_HASH =
  "scrypt:0a1b2c3d4e5f0a1b2c3d4e5f0a1b2c3d:0f1e2d3c4b5a69780f1e2d3c4b5a69780f1e2d3c4b5a69780f1e2d3c4b5a69780f1e2d3c4b5a69780f1e2d3c4b5a69780f1e2d3c4b5a69780f1e2d3c4b5a6978";

export async function POST(request: Request) {
  if (!checkSameOrigin(request)) {
    return jsonNoStore({ error: "Forbidden" }, { status: 403 });
  }

  const ip = getClientIp(request);
  const ipLimit = await rateLimitPersistent(`admin:login:ip:${ip}`, {
    maxAttempts: 6,
    windowMs: 15 * 60 * 1000,
    lockoutMs: 15 * 60 * 1000,
  });
  if (!ipLimit.allowed) {
    return jsonNoStore(
      { error: "Too many admin login attempts. Please wait." },
      { status: 429, headers: { "Retry-After": String(ipLimit.retryAfterSec) } }
    );
  }

  let body: { username?: unknown; password?: unknown };
  try {
    body = (await request.json()) as { username?: unknown; password?: unknown };
  } catch {
    return jsonNoStore({ error: "Invalid request" }, { status: 400 });
  }

  const username = typeof body.username === "string" ? body.username.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (!username || !password || username.length > 64 || password.length > 256) {
    return jsonNoStore({ error: "Invalid admin credentials" }, { status: 401 });
  }

  const adminSecret = process.env.ADMIN_SECRET?.trim() || "";
  const hasStrongAdminSecret = adminSecret.length >= 8;

  // 1. Allow 'admin' only when ADMIN_SECRET is explicitly configured in environment
  const isEnvAdmin =
    username === "admin" && hasStrongAdminSecret && timingSafeEqualString(password, adminSecret);

  // 2. Allow any user marked isAdmin in the DB, verified against their salted scrypt hash
  let isDbAdmin = false;
  if (!isEnvAdmin) {
    const dbUser = await getUserConfigAsync(username);
    if (dbUser && dbUser.isAdmin) {
      const hashOk = verifyPasswordHash(password, dbUser.passwordHash);
      const secretOk = hasStrongAdminSecret && timingSafeEqualString(password, adminSecret);
      isDbAdmin = hashOk || secretOk;
    } else {
      verifyPasswordHash(password, DUMMY_HASH);
    }
  }

  if (!isEnvAdmin && !isDbAdmin) {
    return jsonNoStore({ error: "Invalid admin credentials" }, { status: 401 });
  }

  await resetRateLimitPersistent(`admin:login:ip:${ip}`);

  const { token, payload } = createAdminSessionToken(username);
  const res = jsonNoStore({
    success: true,
    username,
    csrfToken: payload.csrf,
  });
  return attachAdminCookie(res, token);
}
