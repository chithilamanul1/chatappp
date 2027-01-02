import crypto from "crypto";
import { NextResponse } from "next/server";

export type SessionStage = "2fa" | "decoy" | "chat" | "locked";

export interface SessionPayload {
  uid: string;
  stage: SessionStage;
  iat: number;
  exp: number;
  jti: string;
  csrf: string;
}

export const SESSION_COOKIE_NAME = "__Host-sid";
export const DEV_SESSION_COOKIE_NAME = "sid";

const SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 hours max session
const SCRYPT_KEYLEN = 64;

const globalForSecurity = globalThis as unknown as {
  __devSessionSecret?: string;
  __prodSessionSecret?: string;
  __ephemeralMsgKey?: Buffer;
  __rateLimitMap?: Map<string, { count: number; resetAt: number; lockedUntil: number }>;
};

export function getCookieName(): string {
  return process.env.NODE_ENV === "production" ? SESSION_COOKIE_NAME : DEV_SESSION_COOKIE_NAME;
}

function getSessionSecret(): Buffer {
  const configured = process.env.SESSION_SECRET?.trim();
  if (configured && configured.length >= 32) {
    return crypto.createHash("sha256").update(configured).digest();
  }
  if (process.env.NODE_ENV === "production") {
    // Never fall back to a hardcoded secret — generate an unpredictable random secret per process
    if (!globalForSecurity.__prodSessionSecret) {
      globalForSecurity.__prodSessionSecret = crypto.randomBytes(48).toString("hex");
      console.error("[SECURITY] SESSION_SECRET env var is missing or <32 chars. Using random ephemeral secret (set SESSION_SECRET in Dokploy!).");
    }
    return crypto.createHash("sha256").update(globalForSecurity.__prodSessionSecret).digest();
  }
  if (!globalForSecurity.__devSessionSecret) {
    globalForSecurity.__devSessionSecret = crypto.randomBytes(32).toString("hex");
  }
  return crypto.createHash("sha256").update(globalForSecurity.__devSessionSecret).digest();
}

export function timingSafeEqualString(a: string, b: string): boolean {
  const aHash = crypto.createHash("sha256").update(a).digest();
  const bHash = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(aHash, bHash);
}

/**
 * Verifies a password against a stored salted scrypt hash in the format:
 *   scrypt:<saltHex>:<derivedKeyHex>
 */
export function verifyPasswordHash(password: string, storedHash?: string): boolean {
  if (!storedHash || typeof password !== "string" || password.length === 0 || password.length > 256) {
    return false;
  }
  const parts = storedHash.split(":");
  if (parts.length !== 3 || parts[0] !== "scrypt") {
    return false;
  }
  const [, saltHex, hashHex] = parts;
  if (!/^[a-f0-9]+$/i.test(saltHex) || !/^[a-f0-9]+$/i.test(hashHex)) {
    return false;
  }
  try {
    const salt = Buffer.from(saltHex, "hex");
    const expected = Buffer.from(hashHex, "hex");
    const derived = crypto.scryptSync(password, salt, expected.length);
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16);
  const derived = crypto.scryptSync(password, salt, SCRYPT_KEYLEN);
  return `scrypt:${salt.toString("hex")}:${derived.toString("hex")}`;
}

export function createSessionToken(uid: string, stage: SessionStage, existingCsrf?: string): {
  token: string;
  payload: SessionPayload;
} {
  const now = Math.floor(Date.now() / 1000);
  const payload: SessionPayload = {
    uid,
    stage,
    iat: now,
    exp: now + SESSION_TTL_SECONDS,
    jti: crypto.randomBytes(16).toString("hex"),
    csrf: existingCsrf || crypto.randomBytes(24).toString("base64url"),
  };
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", getSessionSecret()).update(body).digest("base64url");
  return { token: `${body}.${sig}`, payload };
}

export function verifySessionToken(token: string | undefined | null): SessionPayload | null {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;
  try {
    const expectedSig = crypto.createHmac("sha256", getSessionSecret()).update(body).digest("base64url");
    if (!timingSafeEqualString(sig, expectedSig)) return null;
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as SessionPayload;
    const now = Math.floor(Date.now() / 1000);
    if (!payload.uid || !payload.stage || !payload.exp || payload.exp < now || !payload.csrf) {
      return null;
    }
    if (!["2fa", "decoy", "chat", "locked"].includes(payload.stage)) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export function readCookieFromRequest(request: Request, name: string): string | null {
  const header = request.headers.get("cookie");
  if (!header) return null;
  const pairs = header.split(";");
  for (const pair of pairs) {
    const idx = pair.indexOf("=");
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    if (key === name) {
      return decodeURIComponent(pair.slice(idx + 1).trim());
    }
  }
  return null;
}

export function getSessionFromRequest(request: Request): SessionPayload | null {
  const cookieName = getCookieName();
  const token = readCookieFromRequest(request, cookieName);
  return verifySessionToken(token);
}

export function attachSessionCookie(response: NextResponse, token: string): NextResponse {
  const isProd = process.env.NODE_ENV === "production";
  response.cookies.set({
    name: getCookieName(),
    value: token,
    httpOnly: true,
    secure: isProd,
    sameSite: "strict",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
  return response;
}

export function clearSessionCookie(response: NextResponse): NextResponse {
  const isProd = process.env.NODE_ENV === "production";
  response.cookies.set({
    name: getCookieName(),
    value: "",
    httpOnly: true,
    secure: isProd,
    sameSite: "strict",
    path: "/",
    maxAge: 0,
  });
  return response;
}

export const ADMIN_COOKIE_NAME = "__Host-admin-sid";
export const DEV_ADMIN_COOKIE_NAME = "admin-sid";

export function getAdminCookieName(): string {
  return process.env.NODE_ENV === "production" ? ADMIN_COOKIE_NAME : DEV_ADMIN_COOKIE_NAME;
}

export interface AdminSessionPayload {
  admin: boolean;
  username: string;
  iat: number;
  exp: number;
  jti: string;
  csrf: string;
}

export function createAdminSessionToken(username: string): { token: string; payload: AdminSessionPayload } {
  const now = Math.floor(Date.now() / 1000);
  const payload: AdminSessionPayload = {
    admin: true,
    username,
    iat: now,
    exp: now + 60 * 60 * 6,
    jti: crypto.randomBytes(16).toString("hex"),
    csrf: crypto.randomBytes(24).toString("base64url"),
  };
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", getSessionSecret()).update(body).digest("base64url");
  return { token: `${body}.${sig}`, payload };
}

export function verifyAdminSessionToken(token: string | undefined | null): AdminSessionPayload | null {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;
  try {
    const expectedSig = crypto.createHmac("sha256", getSessionSecret()).update(body).digest("base64url");
    if (!timingSafeEqualString(sig, expectedSig)) return null;
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as AdminSessionPayload;
    const now = Math.floor(Date.now() / 1000);
    if (!payload.admin || !payload.exp || payload.exp < now || !payload.csrf) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export function getAdminSessionFromRequest(request: Request): AdminSessionPayload | null {
  const token = readCookieFromRequest(request, getAdminCookieName());
  return verifyAdminSessionToken(token);
}

export function attachAdminCookie(response: NextResponse, token: string): NextResponse {
  const isProd = process.env.NODE_ENV === "production";
  response.cookies.set({
    name: getAdminCookieName(),
    value: token,
    httpOnly: true,
    secure: isProd,
    sameSite: "strict",
    path: "/",
    maxAge: 60 * 60 * 6,
  });
  return response;
}

export function clearAdminCookie(response: NextResponse): NextResponse {
  const isProd = process.env.NODE_ENV === "production";
  response.cookies.set({
    name: getAdminCookieName(),
    value: "",
    httpOnly: true,
    secure: isProd,
    sameSite: "strict",
    path: "/",
    maxAge: 0,
  });
  return response;
}

export function applyNoStoreHeaders<T extends Response>(response: T): T {
  response.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, private");
  response.headers.set("Pragma", "no-cache");
  response.headers.set("X-Content-Type-Options", "nosniff");
  return response;
}

export function jsonNoStore(data: unknown, init?: ResponseInit): NextResponse {
  const res = NextResponse.json(data, init);
  return applyNoStoreHeaders(res);
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first && /^[a-fA-F0-9:.]+$/.test(first)) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp && /^[a-fA-F0-9:.]+$/.test(realIp)) return realIp;
  return "unknown";
}

export function checkSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  if (!origin) {
    // Allow non-CORS same-origin fetches only if sec-fetch-site is same-origin or absent (e.g., curl blocked by auth/CSRF)
    const fetchSite = request.headers.get("sec-fetch-site");
    return !fetchSite || fetchSite === "same-origin" || fetchSite === "none";
  }
  try {
    const originHost = new URL(origin).host;
    if (host && originHost === host) return true;
    const allowed = (process.env.ALLOWED_ORIGINS || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    return allowed.includes(origin);
  } catch {
    return false;
  }
}

export function verifyCsrfHeader(request: Request, session: SessionPayload): boolean {
  const token = request.headers.get("x-csrf-token");
  if (!token) return false;
  return timingSafeEqualString(token, session.csrf);
}

export function verifyAdminCsrfHeader(request: Request, session: AdminSessionPayload): boolean {
  const token = request.headers.get("x-csrf-token");
  if (!token) return false;
  return timingSafeEqualString(token, session.csrf);
}

export function signShortToken(data: Record<string, unknown>, ttlSeconds: number): string {
  const now = Math.floor(Date.now() / 1000);
  const payload = { ...data, exp: now + ttlSeconds };
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", getSessionSecret()).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export function verifyShortToken<T extends Record<string, unknown>>(token: string | undefined | null): T | null {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;
  try {
    const expectedSig = crypto.createHmac("sha256", getSessionSecret()).update(body).digest("base64url");
    if (!timingSafeEqualString(sig, expectedSig)) return null;
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as T & { exp?: number };
    const now = Math.floor(Date.now() / 1000);
    if (!payload.exp || payload.exp < now) return null;
    return payload;
  } catch {
    return null;
  }
}

export function rateLimit(
  key: string,
  options: { maxAttempts: number; windowMs: number; lockoutMs?: number }
): { allowed: boolean; retryAfterSec: number } {
  if (!globalForSecurity.__rateLimitMap) {
    globalForSecurity.__rateLimitMap = new Map();
  }
  const store = globalForSecurity.__rateLimitMap;
  const now = Date.now();

  // Periodically prune expired records to bound memory growth
  if (store.size > 5000) {
    for (const [k, v] of store.entries()) {
      if (v.resetAt < now && v.lockedUntil < now) store.delete(k);
    }
  }

  const record = store.get(key);
  if (record && record.lockedUntil > now) {
    return { allowed: false, retryAfterSec: Math.ceil((record.lockedUntil - now) / 1000) };
  }
  if (!record || record.resetAt <= now) {
    store.set(key, { count: 1, resetAt: now + options.windowMs, lockedUntil: 0 });
    return { allowed: true, retryAfterSec: 0 };
  }
  record.count += 1;
  if (record.count > options.maxAttempts) {
    if (options.lockoutMs) {
      record.lockedUntil = now + options.lockoutMs;
      return { allowed: false, retryAfterSec: Math.ceil(options.lockoutMs / 1000) };
    }
    return { allowed: false, retryAfterSec: Math.ceil((record.resetAt - now) / 1000) };
  }
  return { allowed: true, retryAfterSec: 0 };
}

export function resetRateLimit(key: string): void {
  globalForSecurity.__rateLimitMap?.delete(key);
}

// --- At-rest AES-256-GCM encryption for message content ---

const ENC_PREFIX = "enc:v1:";

function getMessageEncryptionKey(): Buffer {
  const raw =
    process.env.MESSAGE_ENCRYPTION_KEY?.trim() ||
    process.env.SESSION_SECRET?.trim() ||
    "";
  if (!raw) {
    if (!globalForSecurity.__ephemeralMsgKey) {
      globalForSecurity.__ephemeralMsgKey = crypto.randomBytes(32);
      console.error("[SECURITY] MESSAGE_ENCRYPTION_KEY env var is missing. Using random ephemeral key (set MESSAGE_ENCRYPTION_KEY in Dokploy!).");
    }
    return globalForSecurity.__ephemeralMsgKey;
  }
  if (/^[a-f0-9]{64}$/i.test(raw)) {
    return Buffer.from(raw, "hex");
  }
  try {
    const decoded = Buffer.from(raw, "base64");
    if (decoded.length === 32) return decoded;
  } catch {
    // fallback below
  }
  return crypto.createHash("sha256").update(raw).digest();
}

export function encryptTextAtRest(plaintext: string): string {
  const key = getMessageEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${ENC_PREFIX}${iv.toString("base64url")}:${tag.toString("base64url")}:${encrypted.toString("base64url")}`;
}

export function decryptTextAtRest(stored: string): string {
  if (!stored || !stored.startsWith(ENC_PREFIX)) {
    // Backward compatibility for legacy unencrypted messages
    return stored;
  }
  const key = getMessageEncryptionKey();
  const parts = stored.slice(ENC_PREFIX.length).split(":");
  if (parts.length !== 3) return "[Encrypted message corrupted]";
  try {
    const [ivB64, tagB64, dataB64] = parts;
    const decipher = crypto.createDecipheriv("aes-256-gcm", key, Buffer.from(ivB64, "base64url"));
    decipher.setAuthTag(Buffer.from(tagB64, "base64url"));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataB64, "base64url")),
      decipher.final(),
    ]);
    return decrypted.toString("utf8");
  } catch {
    return "[Encrypted message corrupted]";
  }
}

const BIN_MAGIC = Buffer.from("SCG1", "ascii"); // 4-byte header + 12-byte IV + 16-byte tag + ciphertext

export function encryptBufferAtRest(plain: Buffer): Buffer {
  const key = getMessageEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plain), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([BIN_MAGIC, iv, tag, encrypted]);
}

export function decryptBufferAtRest(stored: Buffer): Buffer {
  if (stored.length < 32 || !stored.subarray(0, 4).equals(BIN_MAGIC)) {
    return stored;
  }
  const key = getMessageEncryptionKey();
  const iv = stored.subarray(4, 16);
  const tag = stored.subarray(16, 32);
  const ciphertext = stored.subarray(32);
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

export const ALLOWED_STICKER_URLS = new Set<string>([
  "https://fonts.gstatic.com/s/e/notoemoji/latest/1f97a/512.gif",
  "https://fonts.gstatic.com/s/e/notoemoji/latest/2764_fe0f/512.gif",
  "https://fonts.gstatic.com/s/e/notoemoji/latest/1f602/512.gif",
  "https://fonts.gstatic.com/s/e/notoemoji/latest/1f62d/512.gif",
  "https://fonts.gstatic.com/s/e/notoemoji/latest/1f92c/512.gif",
  "https://fonts.gstatic.com/s/e/notoemoji/latest/1f618/512.gif",
  "https://fonts.gstatic.com/s/e/notoemoji/latest/1f44d/512.gif",
  "https://fonts.gstatic.com/s/e/notoemoji/latest/1f44e/512.gif",
  "https://fonts.gstatic.com/s/e/notoemoji/latest/2728/512.gif",
  "https://fonts.gstatic.com/s/e/notoemoji/latest/1f525/512.gif",
]);

export const ALLOWED_REACTION_EMOJIS = new Set<string>(["👍", "❤️", "😂", "😮", "😢", "🙏"]);

export function isAllowedPushEndpoint(endpoint: string): boolean {
  try {
    const url = new URL(endpoint);
    if (url.protocol !== "https:") return false;
    const host = url.hostname.toLowerCase();
    return (
      host === "fcm.googleapis.com" ||
      host.endsWith(".push.services.mozilla.com") ||
      host.endsWith(".push.apple.com") ||
      host.endsWith(".notify.windows.com") ||
      host === "updates.push.services.mozilla.com" ||
      host === "android.googleapis.com"
    );
  } catch {
    return false;
  }
}

export function isSafeMediaUrl(urlStr: string): boolean {
  if (urlStr.startsWith("/api/media/")) return true;
  if (ALLOWED_STICKER_URLS.has(urlStr)) return true;
  return false;
}

export function detectAllowedMediaType(
  buffer: Buffer,
  declaredMime: string
): { mime: string; ext: string; category: "image" | "video" | "audio" } | null {
  if (buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: "image/jpeg", ext: "jpg", category: "image" };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47 &&
    buffer[4] === 0x0d && buffer[5] === 0x0a && buffer[6] === 0x1a && buffer[7] === 0x0a
  ) {
    return { mime: "image/png", ext: "png", category: "image" };
  }
  // GIF: GIF87a / GIF89a
  const ascii4 = buffer.subarray(0, 4).toString("ascii");
  if (ascii4 === "GIF8") {
    return { mime: "image/gif", ext: "gif", category: "image" };
  }
  // WEBP: RIFF....WEBP
  if (ascii4 === "RIFF" && buffer.subarray(8, 12).toString("ascii") === "WEBP") {
    return { mime: "image/webp", ext: "webp", category: "image" };
  }
  // OGG: OggS
  if (ascii4 === "OggS") {
    return { mime: "audio/ogg", ext: "ogg", category: "audio" };
  }
  // WEBM / MKV: 1A 45 DF A3
  if (buffer[0] === 0x1a && buffer[1] === 0x45 && buffer[2] === 0xdf && buffer[3] === 0xa3) {
    if (declaredMime.startsWith("audio/")) {
      return { mime: "audio/webm", ext: "webm", category: "audio" };
    }
    return { mime: "video/webm", ext: "webm", category: "video" };
  }
  // MP4 / M4A: ....ftyp
  if (buffer.subarray(4, 8).toString("ascii") === "ftyp") {
    if (declaredMime.startsWith("audio/")) {
      return { mime: "audio/mp4", ext: "m4a", category: "audio" };
    }
    return { mime: "video/mp4", ext: "mp4", category: "video" };
  }
  // MP3: ID3 or FF FB / FF F3 / FF F2
  if (
    buffer.subarray(0, 3).toString("ascii") === "ID3" ||
    (buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0)
  ) {
    return { mime: "audio/mpeg", ext: "mp3", category: "audio" };
  }

  return null;
}

export function extractLegacyStoragePath(urlStr: string): string | null {
  try {
    const parsed = new URL(urlStr);
    const marker = "/storage/v1/object/public/chat-media/";
    const idx = parsed.pathname.indexOf(marker);
    if (idx === -1) return null;
    const raw = parsed.pathname.slice(idx + marker.length);
    if (!raw || raw.includes("..") || raw.includes("\\")) return null;
    return decodeURIComponent(raw);
  } catch {
    return null;
  }
}

export function safeRandomId(): string {
  return crypto.randomUUID();
}
