import {
  deleteUserFromDb,
  getAllRoomsList,
  getAllUsersList,
  getUserConfig,
  saveUserToDb,
  ServerUserConfig,
} from "@/lib/auth-config";
import {
  checkSameOrigin,
  getAdminSessionFromRequest,
  hashPassword,
  jsonNoStore,
  verifyAdminCsrfHeader,
} from "@/lib/security";

export async function GET(request: Request) {
  const admin = getAdminSessionFromRequest(request);
  if (!admin || !admin.admin) {
    return jsonNoStore({ error: "Unauthorized" }, { status: 401 });
  }

  const users = await getAllUsersList();
  const rooms = await getAllRoomsList();
  return jsonNoStore({ users, rooms });
}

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
    id?: unknown;
    password?: unknown;
    partnerId?: unknown;
    room?: unknown;
    displayName?: unknown;
    partnerInitials?: unknown;
    requiresThemeGate?: unknown;
    themeGateColor?: unknown;
    themeGateMinHoldMs?: unknown;
    lockOnHide?: unknown;
    isDisguised?: unknown;
    canSeePartnerMeta?: unknown;
    duressCode?: unknown;
    decoyCode?: unknown;
    isAdmin?: unknown;
  };

  try {
    body = (await request.json()) as typeof body;
  } catch {
    return jsonNoStore({ error: "Invalid JSON" }, { status: 400 });
  }

  const id = typeof body.id === "string" ? body.id.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const partnerId = typeof body.partnerId === "string" ? body.partnerId.trim().toLowerCase() : "";
  const room = typeof body.room === "string" ? body.room.trim() : "room1";

  if (!id || id.length > 32 || !/^[a-z0-9_-]+$/.test(id)) {
    return jsonNoStore({ error: "Username must be 1-32 letters, numbers, dashes, or underscores." }, { status: 400 });
  }

  const existing = getUserConfig(id);

  // If new user, password is required
  if (!existing && (!password || password.length < 1)) {
    return jsonNoStore({ error: "Password is required for new users." }, { status: 400 });
  }

  const passwordHash = password ? hashPassword(password) : existing!.passwordHash;
  const duressCode = typeof body.duressCode === "string" && body.duressCode.trim() ? body.duressCode.trim() : "0";
  const duressPasswordHash = hashPassword(duressCode);
  const decoyCode = typeof body.decoyCode === "string" && body.decoyCode.trim() ? body.decoyCode.trim() : "110425";
  const decoyUnlockHash = hashPassword(decoyCode);

  const userConfig: ServerUserConfig = {
    id,
    partnerId: partnerId || (existing?.partnerId || id),
    room: room || (existing?.room || "room1"),
    passwordHash,
    duressPasswordHash,
    unlockPasswordHash: passwordHash,
    decoyUnlockHash,
    displayName: typeof body.displayName === "string" && body.displayName.trim() ? body.displayName.trim() : id,
    partnerInitials: typeof body.partnerInitials === "string" && body.partnerInitials.trim() ? body.partnerInitials.trim().slice(0, 4) : "P",
    requiresThemeGate: Boolean(body.requiresThemeGate),
    themeGateColor: typeof body.themeGateColor === "string" ? body.themeGateColor : "Purple",
    themeGateMinHoldMs: typeof body.themeGateMinHoldMs === "number" ? body.themeGateMinHoldMs : 1200,
    lockOnHide: Boolean(body.lockOnHide),
    isDisguised: Boolean(body.isDisguised),
    canSeePartnerMeta: Boolean(body.canSeePartnerMeta),
    isAdmin: Boolean(body.isAdmin),
  };

  await saveUserToDb(userConfig);

  return jsonNoStore({
    success: true,
    user: {
      id: userConfig.id,
      partnerId: userConfig.partnerId,
      room: userConfig.room,
      displayName: userConfig.displayName,
      partnerInitials: userConfig.partnerInitials,
      requiresThemeGate: userConfig.requiresThemeGate,
      lockOnHide: userConfig.lockOnHide,
      isDisguised: userConfig.isDisguised,
      canSeePartnerMeta: userConfig.canSeePartnerMeta,
      isAdmin: userConfig.isAdmin,
    },
  });
}

export async function DELETE(request: Request) {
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

  let body: { id?: unknown };
  try {
    body = (await request.json()) as { id?: unknown };
  } catch {
    return jsonNoStore({ error: "Invalid JSON" }, { status: 400 });
  }

  const id = typeof body.id === "string" ? body.id.trim().toLowerCase() : "";
  if (!id) {
    return jsonNoStore({ error: "User ID is required" }, { status: 400 });
  }

  const deleted = await deleteUserFromDb(id);
  return jsonNoStore({ success: deleted });
}
