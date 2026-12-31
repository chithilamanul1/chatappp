import { createRoomInDb, deleteRoomInDb, getAllRoomsList } from "@/lib/auth-config";
import {
  checkSameOrigin,
  getAdminSessionFromRequest,
  jsonNoStore,
  verifyAdminCsrfHeader,
} from "@/lib/security";

export async function GET(request: Request) {
  const admin = getAdminSessionFromRequest(request);
  if (!admin || !admin.admin) {
    return jsonNoStore({ error: "Unauthorized" }, { status: 401 });
  }

  const rooms = await getAllRoomsList();
  return jsonNoStore({ rooms });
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

  let body: { id?: unknown; name?: unknown; description?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return jsonNoStore({ error: "Invalid JSON" }, { status: 400 });
  }

  const id = typeof body.id === "string" ? body.id.trim().toLowerCase() : "";
  const name = typeof body.name === "string" ? body.name.trim() : id;
  const description = typeof body.description === "string" ? body.description.trim() : "";

  if (!id || !/^[a-z0-9_-]+$/.test(id)) {
    return jsonNoStore({ error: "Invalid Room ID. Use letters, numbers, hyphens, and underscores." }, { status: 400 });
  }

  const room = await createRoomInDb(id, name, description);
  return jsonNoStore({ success: true, room });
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
    return jsonNoStore({ error: "Room ID is required" }, { status: 400 });
  }

  const deleted = await deleteRoomInDb(id);
  return jsonNoStore({ success: deleted });
}
