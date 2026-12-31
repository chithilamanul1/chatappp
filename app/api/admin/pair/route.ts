import { createRoomInDb, saveUserToDb, ServerUserConfig } from "@/lib/auth-config";
import {
  checkSameOrigin,
  getAdminSessionFromRequest,
  hashPassword,
  jsonNoStore,
  verifyAdminCsrfHeader,
} from "@/lib/security";

export async function POST(request: Request) {
  if (!checkSameOrigin(request)) {
    return jsonNoStore({ error: "Forbidden" }, { status: 403 });
  }

  const admin = getAdminSessionFromRequest(request);
  if (!admin || !admin.admin) {
    return jsonNoStore({ error: "Unauthorized" }, { status: 401 });
  }
  if (!verifyAdminCsrfHeader(request, admin)) {
    return jsonNoStore({ error: "Invalid request token" }, { status: 403 });
  }

  let body: {
    room?: { id?: unknown; name?: unknown; description?: unknown };
    user1?: { id?: unknown; password?: unknown; displayName?: unknown; disguise?: unknown };
    user2?: { id?: unknown; password?: unknown; displayName?: unknown; disguise?: unknown };
  };

  try {
    body = (await request.json()) as typeof body;
  } catch {
    return jsonNoStore({ error: "Invalid JSON" }, { status: 400 });
  }

  const roomId = typeof body.room?.id === "string" ? body.room.id.trim().toLowerCase() : "";
  const roomName = typeof body.room?.name === "string" ? body.room.name.trim() : roomId;

  const u1Id = typeof body.user1?.id === "string" ? body.user1.id.trim().toLowerCase() : "";
  const u1Pass = typeof body.user1?.password === "string" ? body.user1.password : "";
  const u1Name = typeof body.user1?.displayName === "string" ? body.user1.displayName.trim() : u1Id;

  const u2Id = typeof body.user2?.id === "string" ? body.user2.id.trim().toLowerCase() : "";
  const u2Pass = typeof body.user2?.password === "string" ? body.user2.password : "";
  const u2Name = typeof body.user2?.displayName === "string" ? body.user2.displayName.trim() : u2Id;

  if (!roomId || !/^[a-z0-9_-]+$/.test(roomId)) {
    return jsonNoStore({ error: "Invalid Room ID (letters, numbers, underscores only)." }, { status: 400 });
  }
  if (!u1Id || !u1Pass || !u2Id || !u2Pass) {
    return jsonNoStore({ error: "Both users must have a username and password." }, { status: 400 });
  }
  if (u1Id === u2Id) {
    return jsonNoStore({ error: "Usernames must be different." }, { status: 400 });
  }

  const u1Hash = hashPassword(u1Pass);
  const u2Hash = hashPassword(u2Pass);
  const duressHash = hashPassword("0");
  const decoyHash = hashPassword("110425");

  const config1: ServerUserConfig = {
    id: u1Id,
    partnerId: u2Id,
    room: roomId,
    passwordHash: u1Hash,
    duressPasswordHash: duressHash,
    unlockPasswordHash: u1Hash,
    decoyUnlockHash: decoyHash,
    displayName: u1Name || u1Id,
    partnerInitials: (u2Name || u2Id).slice(0, 2).toUpperCase(),
    requiresThemeGate: false,
    lockOnHide: false,
    isDisguised: Boolean(body.user1?.disguise),
    canSeePartnerMeta: true,
  };

  const config2: ServerUserConfig = {
    id: u2Id,
    partnerId: u1Id,
    room: roomId,
    passwordHash: u2Hash,
    duressPasswordHash: duressHash,
    unlockPasswordHash: u2Hash,
    decoyUnlockHash: decoyHash,
    displayName: u2Name || u2Id,
    partnerInitials: (u1Name || u1Id).slice(0, 2).toUpperCase(),
    requiresThemeGate: false,
    lockOnHide: false,
    isDisguised: Boolean(body.user2?.disguise),
    canSeePartnerMeta: true,
  };

  await createRoomInDb(roomId, roomName || roomId, `Room for ${u1Id} & ${u2Id}`);
  await saveUserToDb(config1);
  await saveUserToDb(config2);

  return jsonNoStore({
    success: true,
    room: { id: roomId, name: roomName },
    credentials: [
      { username: u1Id, password: u1Pass, partner: u2Id, room: roomId },
      { username: u2Id, password: u2Pass, partner: u1Id, room: roomId },
    ],
  });
}
