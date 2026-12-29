import { getUserConfig } from "@/lib/auth-config";
import {
  deleteStorageFilesForMessages,
  joinReactions,
  splitReactions,
  toClientMessage,
} from "@/lib/messages-helper";
import { getMessagesCollection, parseObjectId } from "@/lib/mongodb";
import {
  ALLOWED_REACTION_EMOJIS,
  checkSameOrigin,
  decryptTextAtRest,
  encryptTextAtRest,
  getSessionFromRequest,
  jsonNoStore,
  rateLimit,
  verifyCsrfHeader,
} from "@/lib/security";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!checkSameOrigin(request)) {
    return jsonNoStore({ error: "Forbidden" }, { status: 403 });
  }

  const session = getSessionFromRequest(request);
  if (!session || session.stage !== "chat") {
    return jsonNoStore({ error: "Unauthorized" }, { status: 401 });
  }
  if (!verifyCsrfHeader(request, session)) {
    return jsonNoStore({ error: "Invalid request token" }, { status: 403 });
  }

  const user = getUserConfig(session.uid);
  if (!user) {
    return jsonNoStore({ error: "Unauthorized" }, { status: 401 });
  }

  const limit = rateLimit(`msg:react:${user.id}`, { maxAttempts: 60, windowMs: 60 * 1000 });
  if (!limit.allowed) {
    return jsonNoStore({ error: "Rate limit exceeded" }, { status: 429 });
  }

  const { id } = await context.params;
  const objectId = parseObjectId(id);
  if (!objectId) {
    return jsonNoStore({ error: "Invalid message id" }, { status: 400 });
  }

  let body: { emoji?: unknown };
  try {
    body = (await request.json()) as { emoji?: unknown };
  } catch {
    return jsonNoStore({ error: "Invalid request" }, { status: 400 });
  }

  const emoji = typeof body.emoji === "string" ? body.emoji : "";
  if (!ALLOWED_REACTION_EMOJIS.has(emoji)) {
    return jsonNoStore({ error: "Invalid reaction" }, { status: 400 });
  }

  try {
    const col = await getMessagesCollection();
    const existing = await col.findOne({
      _id: objectId,
      sender: { $in: [user.id, user.partnerId] },
    });

    if (!existing) {
      return jsonNoStore({ error: "Not found" }, { status: 404 });
    }

    const decrypted = decryptTextAtRest(existing.content || "");
    const { base, reactions } = splitReactions(decrypted);
    const updatedReactions: Record<string, number> = reactions ? { ...reactions } : {};
    updatedReactions[emoji] = Math.min((updatedReactions[emoji] || 0) + 1, 999);

    const newEncrypted = encryptTextAtRest(joinReactions(base, updatedReactions));
    await col.updateOne({ _id: objectId }, { $set: { content: newEncrypted } });

    return jsonNoStore({
      message: toClientMessage(
        { ...existing, content: newEncrypted },
        user.id,
        Boolean(user.canSeePartnerMeta)
      ),
    });
  } catch {
    return jsonNoStore({ error: "Service unavailable" }, { status: 503 });
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!checkSameOrigin(request)) {
    return jsonNoStore({ error: "Forbidden" }, { status: 403 });
  }

  const session = getSessionFromRequest(request);
  if (!session || session.stage !== "chat") {
    return jsonNoStore({ error: "Unauthorized" }, { status: 401 });
  }
  if (!verifyCsrfHeader(request, session)) {
    return jsonNoStore({ error: "Invalid request token" }, { status: 403 });
  }

  const user = getUserConfig(session.uid);
  if (!user) {
    return jsonNoStore({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const objectId = parseObjectId(id);
  if (!objectId) {
    return jsonNoStore({ error: "Invalid message id" }, { status: 400 });
  }

  try {
    const col = await getMessagesCollection();
    const existing = await col.findOne({
      _id: objectId,
      sender: { $in: [user.id, user.partnerId] },
    });

    if (!existing) {
      return jsonNoStore({ error: "Not found" }, { status: 404 });
    }

    const isAllowed = existing.sender === user.id || existing.message_type === "image_once";
    if (!isAllowed) {
      return jsonNoStore({ error: "Forbidden" }, { status: 403 });
    }

    await col.deleteOne({ _id: objectId });
    await deleteStorageFilesForMessages([existing]);

    return jsonNoStore({ success: true });
  } catch {
    return jsonNoStore({ error: "Service unavailable" }, { status: 503 });
  }
}
