export interface ServerUserConfig {
  id: string;
  partnerId: string;
  room: string;
  passwordHash: string;
  altPasswordHashes?: string[];
  duressPasswordHash?: string;
  unlockPasswordHash?: string;
  lockOnHide?: boolean;
  requiresThemeGate?: boolean;
  themeGateColor?: string;
  themeGateMinHoldMs?: number;
  decoyUnlockHash?: string;
  isDisguised?: boolean;
  displayName?: string;
  partnerInitials?: string;
  countdownTarget?: string;
  canSeePartnerMeta?: boolean;
  alertOnOnline?: boolean;
  alertLabel?: string;
}

let cachedRaw: string | undefined;
let cachedUsers: Map<string, ServerUserConfig> | null = null;

function loadUsers(): Map<string, ServerUserConfig> {
  const raw = process.env.AUTH_USERS_JSON?.trim();
  if (!raw) {
    throw new Error("AUTH_USERS_JSON environment variable is not configured.");
  }
  if (cachedUsers && cachedRaw === raw) {
    return cachedUsers;
  }
  const parsed = JSON.parse(raw) as unknown;
  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new Error("AUTH_USERS_JSON must be a non-empty JSON array.");
  }
  const map = new Map<string, ServerUserConfig>();
  for (const item of parsed) {
    if (
      !item ||
      typeof item !== "object" ||
      typeof (item as ServerUserConfig).id !== "string" ||
      typeof (item as ServerUserConfig).partnerId !== "string" ||
      typeof (item as ServerUserConfig).room !== "string" ||
      typeof (item as ServerUserConfig).passwordHash !== "string"
    ) {
      throw new Error("Invalid user entry in AUTH_USERS_JSON.");
    }
    const user = item as ServerUserConfig;
    map.set(user.id, user);
  }
  cachedRaw = raw;
  cachedUsers = map;
  return map;
}

export function isAuthConfigured(): boolean {
  try {
    return loadUsers().size > 0;
  } catch {
    return false;
  }
}

export function getUserConfig(userId: string): ServerUserConfig | null {
  try {
    return loadUsers().get(userId) || null;
  } catch {
    return null;
  }
}

export function getAllAllowedUsersForLogin(username: string): ServerUserConfig | null {
  if (typeof username !== "string" || username.length === 0 || username.length > 64) {
    return null;
  }
  return getUserConfig(username.trim());
}

export function getClientSafeProfile(user: ServerUserConfig) {
  return {
    displayName: user.displayName || "Study Contact",
    partnerInitials: user.partnerInitials || "SC",
    isDisguised: Boolean(user.isDisguised),
    lockOnHide: Boolean(user.lockOnHide),
    canSeePartnerMeta: Boolean(user.canSeePartnerMeta),
    countdownTarget: user.countdownTarget || null,
  };
}
