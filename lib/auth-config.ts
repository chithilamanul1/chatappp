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

export const DEFAULT_USERS: ServerUserConfig[] = [
  {
    id: "i",
    partnerId: "user2",
    room: "room1",
    passwordHash: "scrypt:0123456789abcdef0123456789abcdef:db4687c63f8a98eb80a1b14558a70a4254cd157e5dc18a19c1eced5ca118c49545f2c19dd63aa51710ea806a97471d4708cb8f780e2214976aabaf95b922e819",
    altPasswordHashes: [
      "scrypt:123456789abcdef0123456789abcdef0:ced1f5629be7a07816da68fc65c203cf8d600547501a2ec0f9af01cad1a32064d90d929f81e1ae7bb860453392d589c14af91aee7fdf7032acf8d8b550dbdb65"
    ],
    duressPasswordHash: "scrypt:23456789abcdef0123456789abcdef01:9e09747b11219c4be914cd7888e0dbdabe1b2acee0de15b38d0abeecfa5f35250bb36a8f0e21a29eccb51e37f835dffe3d9b99ba61f4afc081289666fbbc4b66",
    unlockPasswordHash: "scrypt:3456789abcdef0123456789abcdef012:4ab5b6bc14c59ebfb76d264bbf9e25a171d8fd3ebe6e9319d95ae9f53f3c0f45743f1de3e6fbfe70fd0a2d68403723051506e6c7c653d2b5bbb767d750b0656d",
    decoyUnlockHash: "scrypt:456789abcdef0123456789abcdef0123:ec6c4c6c85f3564713fdddc03fd5644b595a489e4884b5c0da4c11506478dd65f01d780f7e1e7c9a08eacc684eb9007ff66c78909dbb1ef1de7e39e8cce62966",
    requiresThemeGate: true,
    themeGateColor: "Purple",
    themeGateMinHoldMs: 1200,
    lockOnHide: true,
    isDisguised: true,
    displayName: "Kathy Gomez",
    partnerInitials: "KG",
    alertOnOnline: true,
    canSeePartnerMeta: false,
    countdownTarget: "2026-11-04T00:00:00"
  },
  {
    id: "user2",
    partnerId: "i",
    room: "room1",
    passwordHash: "scrypt:56789abcdef0123456789abcdef01234:73ebc0476d31147717212ccfa75f6845b652b9fac54a9d70009cfcf3f6533327a6429215f8868c6d99570fad47ede97417d3e6fa7751218cb9d757f4ba4bdd25",
    duressPasswordHash: "scrypt:23456789abcdef0123456789abcdef01:9e09747b11219c4be914cd7888e0dbdabe1b2acee0de15b38d0abeecfa5f35250bb36a8f0e21a29eccb51e37f835dffe3d9b99ba61f4afc081289666fbbc4b66",
    unlockPasswordHash: "scrypt:56789abcdef0123456789abcdef01234:73ebc0476d31147717212ccfa75f6845b652b9fac54a9d70009cfcf3f6533327a6429215f8868c6d99570fad47ede97417d3e6fa7751218cb9d757f4ba4bdd25",
    displayName: "Ima",
    partnerInitials: "IM",
    lockOnHide: false,
    canSeePartnerMeta: true
  },
  {
    id: "c",
    partnerId: "r",
    room: "room3",
    passwordHash: "scrypt:6789abcdef0123456789abcdef012345:83ad170aea58ed7b611591d5d831dac0c7114e1d7a45d06d8ac933d790d65c3ce872469b2b136375f21731ad1d31947215ff6b45848861ac91b56d7d9a9e4950",
    duressPasswordHash: "scrypt:23456789abcdef0123456789abcdef01:9e09747b11219c4be914cd7888e0dbdabe1b2acee0de15b38d0abeecfa5f35250bb36a8f0e21a29eccb51e37f835dffe3d9b99ba61f4afc081289666fbbc4b66",
    unlockPasswordHash: "scrypt:6789abcdef0123456789abcdef012345:83ad170aea58ed7b611591d5d831dac0c7114e1d7a45d06d8ac933d790d65c3ce872469b2b136375f21731ad1d31947215ff6b45848861ac91b56d7d9a9e4950",
    requiresThemeGate: true,
    themeGateColor: "Purple",
    themeGateMinHoldMs: 1200,
    lockOnHide: true,
    canSeePartnerMeta: true
  },
  {
    id: "r",
    partnerId: "c",
    room: "room3",
    passwordHash: "scrypt:789abcdef0123456789abcdef0123456:28708018f1e45d370b9b3fa042c56b73788b3a0dc41fefd9b9b982ee5d5b683e8a855775b2bfb801d0cbb6fdb9bbfc5549e3c780f0b5e9d21bbaa41ee56f959e",
    duressPasswordHash: "scrypt:23456789abcdef0123456789abcdef01:9e09747b11219c4be914cd7888e0dbdabe1b2acee0de15b38d0abeecfa5f35250bb36a8f0e21a29eccb51e37f835dffe3d9b99ba61f4afc081289666fbbc4b66",
    unlockPasswordHash: "scrypt:789abcdef0123456789abcdef0123456:28708018f1e45d370b9b3fa042c56b73788b3a0dc41fefd9b9b982ee5d5b683e8a855775b2bfb801d0cbb6fdb9bbfc5549e3c780f0b5e9d21bbaa41ee56f959e",
    lockOnHide: true,
    canSeePartnerMeta: false
  },
  {
    id: "sarah",
    partnerId: "alex",
    room: "room2",
    passwordHash: "scrypt:89abcdef0123456789abcdef01234567:9de27f1ae17746c71bbccdba2da9ebbdd579c487efa9e68347e38cb6623e9b569722a0bc1846fb51132fbc18531f4100b8c134fa30356653d116ca65b7964bca",
    duressPasswordHash: "scrypt:23456789abcdef0123456789abcdef01:9e09747b11219c4be914cd7888e0dbdabe1b2acee0de15b38d0abeecfa5f35250bb36a8f0e21a29eccb51e37f835dffe3d9b99ba61f4afc081289666fbbc4b66",
    unlockPasswordHash: "scrypt:89abcdef0123456789abcdef01234567:9de27f1ae17746c71bbccdba2da9ebbdd579c487efa9e68347e38cb6623e9b569722a0bc1846fb51132fbc18531f4100b8c134fa30356653d116ca65b7964bca",
    isDisguised: true,
    lockOnHide: true,
    canSeePartnerMeta: false
  },
  {
    id: "alex",
    partnerId: "sarah",
    room: "room2",
    passwordHash: "scrypt:89abcdef0123456789abcdef01234567:9de27f1ae17746c71bbccdba2da9ebbdd579c487efa9e68347e38cb6623e9b569722a0bc1846fb51132fbc18531f4100b8c134fa30356653d116ca65b7964bca",
    duressPasswordHash: "scrypt:23456789abcdef0123456789abcdef01:9e09747b11219c4be914cd7888e0dbdabe1b2acee0de15b38d0abeecfa5f35250bb36a8f0e21a29eccb51e37f835dffe3d9b99ba61f4afc081289666fbbc4b66",
    unlockPasswordHash: "scrypt:89abcdef0123456789abcdef01234567:9de27f1ae17746c71bbccdba2da9ebbdd579c487efa9e68347e38cb6623e9b569722a0bc1846fb51132fbc18531f4100b8c134fa30356653d116ca65b7964bca",
    lockOnHide: false,
    canSeePartnerMeta: true
  }
];

let cachedRaw: string | undefined;
let cachedUsers: Map<string, ServerUserConfig> | null = null;

function loadUsers(): Map<string, ServerUserConfig> {
  const raw = process.env.AUTH_USERS_JSON?.trim();

  // If no env var is configured, return the default scrypt-hashed accounts
  if (!raw) {
    if (!cachedUsers || cachedRaw !== "__DEFAULTS__") {
      const map = new Map<string, ServerUserConfig>();
      for (const u of DEFAULT_USERS) {
        map.set(u.id, u);
      }
      cachedUsers = map;
      cachedRaw = "__DEFAULTS__";
    }
    return cachedUsers;
  }

  if (cachedUsers && cachedRaw === raw) {
    return cachedUsers;
  }

  try {
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed) && parsed.length > 0) {
      const map = new Map<string, ServerUserConfig>();
      // Start with defaults, allow AUTH_USERS_JSON to override or augment
      for (const u of DEFAULT_USERS) {
        map.set(u.id, u);
      }
      for (const item of parsed) {
        if (
          item &&
          typeof item === "object" &&
          typeof (item as ServerUserConfig).id === "string" &&
          typeof (item as ServerUserConfig).partnerId === "string" &&
          typeof (item as ServerUserConfig).room === "string" &&
          typeof (item as ServerUserConfig).passwordHash === "string"
        ) {
          const user = item as ServerUserConfig;
          map.set(user.id, user);
        }
      }
      cachedRaw = raw;
      cachedUsers = map;
      return map;
    }
  } catch {
    // If invalid JSON in env, fallback to DEFAULT_USERS
  }

  const map = new Map<string, ServerUserConfig>();
  for (const u of DEFAULT_USERS) {
    map.set(u.id, u);
  }
  cachedUsers = map;
  cachedRaw = "__DEFAULTS__";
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
