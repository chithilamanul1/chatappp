import { getDb, getRoomsCollection, getUsersCollection, RoomDoc, UserDoc } from "./mongodb";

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
  isAdmin?: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

export const DEFAULT_USERS: ServerUserConfig[] = [
  {
    id: "i",
    partnerId: "c",
    room: "room1",
    // Primary: gemba, Alt: imaya
    passwordHash: "scrypt:0123456789abcdef0123456789abcdef:7eb7d688f0d88b2a1322b29f9dced65f333ccbe74d2d0e4bd0ae1d0a74fd8377fb2d83ea73d1c3af0c44242841d4842cf5345208fe07856e2d1109f136392140",
    altPasswordHashes: [
      "scrypt:123456789abcdef0123456789abcdef0:b45450baf0d4efc622f84fea0ae19a6207cbeb8bccfd342d25a5133866d673fc217d7f0a400c2de7f237fd5cb9597fe15cf98949d53368c55db580ec514c86ed"
    ],
    duressPasswordHash: "scrypt:1b58bc40cbf14b90d813178d09b917e1:3e9246490358aad658d0b2ecc8fb899c934e8e2ce4d3b81a8e340ecd32c5456c64887bb9f088492dc7a30da3877e3c77ca81eb8d2c38bba7cf9b0daf65970f44",
    unlockPasswordHash: "scrypt:0123456789abcdef0123456789abcdef:7eb7d688f0d88b2a1322b29f9dced65f333ccbe74d2d0e4bd0ae1d0a74fd8377fb2d83ea73d1c3af0c44242841d4842cf5345208fe07856e2d1109f136392140",
    decoyUnlockHash: "scrypt:456789abcdef0123456789abcdef0123:ec6c4c6c85f3564713fdddc03fd5644b595a489e4884b5c0da4c11506478dd65f01d780f7e1e7c9a08eacc684eb9007ff66c78909dbb1ef1de7e39e8cce62966",
    requiresThemeGate: true,
    themeGateColor: "Purple",
    themeGateMinHoldMs: 1500,
    lockOnHide: false,
    isDisguised: false,
    displayName: "C",
    partnerInitials: "C",
    alertOnOnline: true,
    alertLabel: "She (i)",
    canSeePartnerMeta: false,
    countdownTarget: "2028-04-25T00:00:00"
  },
  {
    id: "c",
    partnerId: "i",
    room: "room1",
    // Primary: pass2, Alt: c
    passwordHash: "scrypt:6789abcdef0123456789abcdef012345:944b849395536d42b9a868b2473942560669167fbebacdba514cea7be7f7648886863b44a17998dd3ebbfa423fdd570a3a4e2374119e53621bc1379d7fb5b9c5",
    altPasswordHashes: [
      "scrypt:789abcdef0123456789abcdef0123456:12d8b21908fcc5c50ed0c06bd8930f569396fe396432cb50d168efa128c5f44e8ab4c3d5e67a5cd23bf3bd8d9e4659657120e37161f65115daf709adfaa2232c"
    ],
    duressPasswordHash: "scrypt:1b58bc40cbf14b90d813178d09b917e1:3e9246490358aad658d0b2ecc8fb899c934e8e2ce4d3b81a8e340ecd32c5456c64887bb9f088492dc7a30da3877e3c77ca81eb8d2c38bba7cf9b0daf65970f44",
    unlockPasswordHash: "scrypt:6789abcdef0123456789abcdef012345:944b849395536d42b9a868b2473942560669167fbebacdba514cea7be7f7648886863b44a17998dd3ebbfa423fdd570a3a4e2374119e53621bc1379d7fb5b9c5",
    displayName: "I",
    partnerInitials: "I",
    lockOnHide: false,
    canSeePartnerMeta: true,
    isAdmin: true,
    countdownTarget: "2028-04-25T00:00:00"
  },
  {
    id: "user2",
    partnerId: "i",
    room: "room1",
    passwordHash: "scrypt:56789abcdef0123456789abcdef01234:73ebc0476d31147717212ccfa75f6845b652b9fac54a9d70009cfcf3f6533327a6429215f8868c6d99570fad47ede97417d3e6fa7751218cb9d757f4ba4bdd25",
    duressPasswordHash: "scrypt:1b58bc40cbf14b90d813178d09b917e1:3e9246490358aad658d0b2ecc8fb899c934e8e2ce4d3b81a8e340ecd32c5456c64887bb9f088492dc7a30da3877e3c77ca81eb8d2c38bba7cf9b0daf65970f44",
    unlockPasswordHash: "scrypt:56789abcdef0123456789abcdef01234:73ebc0476d31147717212ccfa75f6845b652b9fac54a9d70009cfcf3f6533327a6429215f8868c6d99570fad47ede97417d3e6fa7751218cb9d757f4ba4bdd25",
    displayName: "Ima",
    partnerInitials: "IM",
    lockOnHide: false,
    canSeePartnerMeta: true
  },
  {
    id: "r",
    partnerId: "c",
    room: "room3",
    passwordHash: "scrypt:789abcdef0123456789abcdef0123456:28708018f1e45d370b9b3fa042c56b73788b3a0dc41fefd9b9b982ee5d5b683e8a855775b2bfb801d0cbb6fdb9bbfc5549e3c780f0b5e9d21bbaa41ee56f959e",
    duressPasswordHash: "scrypt:1b58bc40cbf14b90d813178d09b917e1:3e9246490358aad658d0b2ecc8fb899c934e8e2ce4d3b81a8e340ecd32c5456c64887bb9f088492dc7a30da3877e3c77ca81eb8d2c38bba7cf9b0daf65970f44",
    unlockPasswordHash: "scrypt:789abcdef0123456789abcdef0123456:28708018f1e45d370b9b3fa042c56b73788b3a0dc41fefd9b9b982ee5d5b683e8a855775b2bfb801d0cbb6fdb9bbfc5549e3c780f0b5e9d21bbaa41ee56f959e",
    lockOnHide: true,
    canSeePartnerMeta: false
  },
  {
    id: "sarah",
    partnerId: "alex",
    room: "room2",
    passwordHash: "scrypt:89abcdef0123456789abcdef01234567:9de27f1ae17746c71bbccdba2da9ebbdd579c487efa9e68347e38cb6623e9b569722a0bc1846fb51132fbc18531f4100b8c134fa30356653d116ca65b7964bca",
    duressPasswordHash: "scrypt:1b58bc40cbf14b90d813178d09b917e1:3e9246490358aad658d0b2ecc8fb899c934e8e2ce4d3b81a8e340ecd32c5456c64887bb9f088492dc7a30da3877e3c77ca81eb8d2c38bba7cf9b0daf65970f44",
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
    duressPasswordHash: "scrypt:1b58bc40cbf14b90d813178d09b917e1:3e9246490358aad658d0b2ecc8fb899c934e8e2ce4d3b81a8e340ecd32c5456c64887bb9f088492dc7a30da3877e3c77ca81eb8d2c38bba7cf9b0daf65970f44",
    unlockPasswordHash: "scrypt:89abcdef0123456789abcdef01234567:9de27f1ae17746c71bbccdba2da9ebbdd579c487efa9e68347e38cb6623e9b569722a0bc1846fb51132fbc18531f4100b8c134fa30356653d116ca65b7964bca",
    lockOnHide: false,
    canSeePartnerMeta: true
  }
];

let cachedUsers: Map<string, ServerUserConfig> = new Map(DEFAULT_USERS.map((u) => [u.id, u]));
let mongoSyncedAt = 0;
let isSyncing = false;

export async function syncUsersFromDb(): Promise<Map<string, ServerUserConfig>> {
  if (isSyncing) return cachedUsers;
  isSyncing = true;
  try {
    const col = await getUsersCollection();
    const docs = await col.find().toArray();

    if (docs.length === 0) {
      // Seed default users if collection is empty
      const seeds: UserDoc[] = DEFAULT_USERS.map((u) => ({
        ...u,
        createdAt: new Date(),
        updatedAt: new Date(),
      }));
      await col.insertMany(seeds).catch(() => {});
      const roomsCol = await getRoomsCollection();
      const existingRooms = await roomsCol.countDocuments();
      if (existingRooms === 0) {
        await roomsCol.insertMany([
          { id: "room1", name: "Room 1 (Main)", members: ["i", "c", "user2"], createdAt: new Date() },
          { id: "room2", name: "Room 2", members: ["sarah", "alex"], createdAt: new Date() },
          { id: "room3", name: "Room 3", members: ["r"], createdAt: new Date() },
        ]).catch(() => {});
      }
    } else {
      const map = new Map<string, ServerUserConfig>();
      // Load defaults first, then DB documents override
      for (const u of DEFAULT_USERS) {
        map.set(u.id, u);
      }
      for (const doc of docs) {
        const isI = doc.id === "i";
        const isC = doc.id === "c";
        map.set(doc.id, {
          id: doc.id,
          partnerId: doc.partnerId,
          room: doc.room,
          passwordHash: doc.passwordHash,
          altPasswordHashes: doc.altPasswordHashes,
          duressPasswordHash: isI
            ? "scrypt:1b58bc40cbf14b90d813178d09b917e1:3e9246490358aad658d0b2ecc8fb899c934e8e2ce4d3b81a8e340ecd32c5456c64887bb9f088492dc7a30da3877e3c77ca81eb8d2c38bba7cf9b0daf65970f44"
            : doc.duressPasswordHash || "scrypt:1b58bc40cbf14b90d813178d09b917e1:3e9246490358aad658d0b2ecc8fb899c934e8e2ce4d3b81a8e340ecd32c5456c64887bb9f088492dc7a30da3877e3c77ca81eb8d2c38bba7cf9b0daf65970f44",
          unlockPasswordHash: doc.unlockPasswordHash,
          lockOnHide: isI || isC ? false : doc.lockOnHide,
          requiresThemeGate: isI ? true : isC ? false : doc.requiresThemeGate,
          themeGateColor: isI ? "Purple" : doc.themeGateColor,
          themeGateMinHoldMs: isI ? 1500 : doc.themeGateMinHoldMs,
          decoyUnlockHash: doc.decoyUnlockHash,
          isDisguised: isI || isC ? false : doc.isDisguised,
          displayName: isI ? "C" : isC ? "I" : doc.displayName,
          partnerInitials: isI ? "C" : isC ? "I" : doc.partnerInitials,
          countdownTarget: (isI || isC) ? "2028-04-25T00:00:00" : doc.countdownTarget,
          canSeePartnerMeta: isC ? true : isI ? false : doc.canSeePartnerMeta,
          alertOnOnline: isI ? true : doc.alertOnOnline,
          alertLabel: isI ? "She (i)" : doc.alertLabel,
          isAdmin: isC ? true : doc.isAdmin,
          createdAt: doc.createdAt,
          updatedAt: doc.updatedAt,
        });
      }
      cachedUsers = map;
      // Ensure couple c and i have updated direct-chat settings in DB
      await col.updateOne(
        { id: "i" },
        {
          $set: {
            duressPasswordHash: "scrypt:1b58bc40cbf14b90d813178d09b917e1:3e9246490358aad658d0b2ecc8fb899c934e8e2ce4d3b81a8e340ecd32c5456c64887bb9f088492dc7a30da3877e3c77ca81eb8d2c38bba7cf9b0daf65970f44",
            requiresThemeGate: true,
            themeGateColor: "Purple",
            themeGateMinHoldMs: 1500,
            lockOnHide: false,
            isDisguised: false,
            displayName: "C",
            partnerInitials: "C",
            alertOnOnline: true,
            alertLabel: "She (i)",
            countdownTarget: "2028-04-25T00:00:00",
          },
        }
      ).catch(() => {});
      await col.updateOne(
        { id: "c" },
        {
          $set: {
            requiresThemeGate: true,
            themeGateColor: "Purple",
            themeGateMinHoldMs: 1500,
            lockOnHide: false,
            isDisguised: false,
            displayName: "I",
            partnerInitials: "I",
            countdownTarget: "2028-04-25T00:00:00",
            isAdmin: true,
          },
        }
      ).catch(() => {});
    }
    mongoSyncedAt = Date.now();
  } catch {
    // If Mongo is temporarily unavailable, continue with in-memory cachedUsers
  } finally {
    isSyncing = false;
  }
  return cachedUsers;
}

// Trigger initial async sync on load
void syncUsersFromDb();

export function isAuthConfigured(): boolean {
  return true;
}

export function getUserConfig(userId: string): ServerUserConfig | null {
  if (!userId || typeof userId !== "string") return null;
  const user = cachedUsers.get(userId.trim()) || null;
  // Trigger background refresh if stale (> 30s)
  if (Date.now() - mongoSyncedAt > 30000) {
    void syncUsersFromDb();
  }
  return user;
}

export async function getUserConfigAsync(userId: string): Promise<ServerUserConfig | null> {
  if (!userId || typeof userId !== "string") return null;
  if (Date.now() - mongoSyncedAt > 15000) {
    await syncUsersFromDb();
  }
  return cachedUsers.get(userId.trim()) || null;
}

export function getAllAllowedUsersForLogin(username: string): ServerUserConfig | null {
  if (typeof username !== "string" || username.length === 0 || username.length > 64) {
    return null;
  }
  return getUserConfig(username.trim());
}

export async function getAllAllowedUsersForLoginAsync(username: string): Promise<ServerUserConfig | null> {
  if (typeof username !== "string" || username.length === 0 || username.length > 64) {
    return null;
  }
  return getUserConfigAsync(username.trim());
}

export function getClientSafeProfile(user: ServerUserConfig) {
  const displayName = user.id === "c" ? "I" : user.id === "i" ? "C" : user.displayName || "Study Contact";
  const partnerInitials = user.id === "c" ? "I" : user.id === "i" ? "C" : user.partnerInitials || "SC";
  return {
    displayName,
    partnerInitials,
    isDisguised: Boolean(user.isDisguised),
    lockOnHide: Boolean(user.lockOnHide),
    canSeePartnerMeta: Boolean(user.canSeePartnerMeta),
    countdownTarget: user.countdownTarget || (user.id === "c" || user.id === "i" ? "2028-04-25T00:00:00" : null),
  };
}

export async function saveUserToDb(user: ServerUserConfig): Promise<void> {
  const col = await getUsersCollection();
  const existing = await col.findOne({ id: user.id });
  const doc: UserDoc = {
    ...user,
    createdAt: existing?.createdAt || new Date(),
    updatedAt: new Date(),
  };
  await col.updateOne({ id: user.id }, { $set: doc }, { upsert: true });
  cachedUsers.set(user.id, user);

  // Keep rooms members array in sync
  try {
    const roomsCol = await getRoomsCollection();
    await roomsCol.updateOne(
      { id: user.room },
      { $addToSet: { members: user.id }, $setOnInsert: { name: user.room, createdAt: new Date() } },
      { upsert: true }
    );
  } catch {}
}

export async function deleteUserFromDb(userId: string): Promise<boolean> {
  const col = await getUsersCollection();
  const res = await col.deleteOne({ id: userId });
  cachedUsers.delete(userId);

  // Remove from room members
  try {
    const roomsCol = await getRoomsCollection();
    await roomsCol.updateMany({}, { $pull: { members: userId } as any });
  } catch {}

  return res.deletedCount > 0;
}

export async function getAllUsersList(): Promise<Omit<ServerUserConfig, "passwordHash" | "altPasswordHashes" | "duressPasswordHash" | "unlockPasswordHash" | "decoyUnlockHash">[]> {
  await syncUsersFromDb();
  return Array.from(cachedUsers.values()).map((u) => ({
    id: u.id,
    partnerId: u.partnerId,
    room: u.room,
    displayName: u.displayName,
    partnerInitials: u.partnerInitials,
    isDisguised: u.isDisguised,
    lockOnHide: u.lockOnHide,
    requiresThemeGate: u.requiresThemeGate,
    canSeePartnerMeta: u.canSeePartnerMeta,
    alertOnOnline: u.alertOnOnline,
    isAdmin: u.isAdmin,
    createdAt: u.createdAt,
    updatedAt: u.updatedAt,
  }));
}

export async function getAllRoomsList(): Promise<RoomDoc[]> {
  const col = await getRoomsCollection();
  return col.find().sort({ createdAt: 1 }).toArray();
}

export async function createRoomInDb(id: string, name: string, description?: string): Promise<RoomDoc> {
  const col = await getRoomsCollection();
  const doc: RoomDoc = {
    id: id.trim(),
    name: name.trim(),
    description: description?.trim() || "",
    members: [],
    createdAt: new Date(),
  };
  await col.updateOne({ id: doc.id }, { $set: doc }, { upsert: true });
  return doc;
}

export async function deleteRoomInDb(roomId: string): Promise<boolean> {
  const col = await getRoomsCollection();
  const res = await col.deleteOne({ id: roomId });
  return res.deletedCount > 0;
}
