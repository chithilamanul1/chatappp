import { getUserConfig } from "@/lib/auth-config";
import { toClientMessage } from "@/lib/messages-helper";
import { getMessagesCollection } from "@/lib/mongodb";
import { getClientNotificationNotice, sendServerPushToPartner } from "@/lib/notifications";
import {
  ALLOWED_STICKER_URLS,
  checkSameOrigin,
  encryptTextAtRest,
  getClientIp,
  getSessionFromRequest,
  jsonNoStore,
  rateLimit,
  verifyCsrfHeader,
} from "@/lib/security";

const MAX_TEXT_LENGTH = 4000;
const MAX_REPLY_PREVIEW_LENGTH = 120;

export async function GET(request: Request) {
  const session = getSessionFromRequest(request);
  if (!session || session.stage !== "chat") {
    return jsonNoStore({ error: "Unauthorized" }, { status: 401 });
  }

  const user = getUserConfig(session.uid);
  if (!user) {
    return jsonNoStore({ error: "Unauthorized" }, { status: 401 });
  }

  const limit = rateLimit(`msg:get:${user.id}`, { maxAttempts: 120, windowMs: 60 * 1000 });
  if (!limit.allowed) {
    return jsonNoStore({ error: "Rate limit exceeded" }, { status: 429 });
  }

  try {
    const col = await getMessagesCollection();
    const rows = await col
      .find({ sender: { $in: [user.id, user.partnerId] } })
      .sort({ created_at: 1 })
      .limit(500)
      .toArray();

    const unreadIds = rows
      .filter((r) => r.sender === user.partnerId && !r.read && r._id)
      .map((r) => r._id!);

    if (unreadIds.length > 0) {
      const now = new Date();
      const ip = getClientIp(request);
      await col.updateMany(
        { _id: { $in: unreadIds } },
        { $set: { read: true, read_at: now, read_by_ip: ip } }
      );
      for (const r of rows) {
        if (r._id && unreadIds.some((id) => id.equals(r._id!))) {
          r.read = true;
          r.read_at = now;
          r.read_by_ip = ip;
        }
      }
    }

    const canSeePartnerMeta = Boolean(user.canSeePartnerMeta);
    const messages = rows.map((row) => toClientMessage(row, user.id, canSeePartnerMeta));
    return jsonNoStore({ messages, notice: getClientNotificationNotice() });
  } catch {
    return jsonNoStore({ error: "Service unavailable" }, { status: 503 });
  }
}

export async function POST(request: Request) {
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

  const limit = rateLimit(`msg:post:${user.id}`, { maxAttempts: 60, windowMs: 60 * 1000 });
  if (!limit.allowed) {
    return jsonNoStore({ error: "Rate limit exceeded" }, { status: 429 });
  }

  let body: { message_type?: unknown; content?: unknown; replyPreview?: unknown };
  try {
    body = (await request.json()) as {
      message_type?: unknown;
      content?: unknown;
      replyPreview?: unknown;
    };
  } catch {
    return jsonNoStore({ error: "Invalid request" }, { status: 400 });
  }

  const messageType = body.message_type === "sticker" ? "sticker" : "text";
  const rawContent = typeof body.content === "string" ? body.content.trim() : "";

  if (!rawContent) {
    return jsonNoStore({ error: "Empty message" }, { status: 400 });
  }

  if (messageType === "sticker") {
    if (!ALLOWED_STICKER_URLS.has(rawContent)) {
      return jsonNoStore({ error: "Invalid sticker" }, { status: 400 });
    }
  } else if (rawContent.length > MAX_TEXT_LENGTH) {
    return jsonNoStore({ error: "Message too long" }, { status: 400 });
  }

  const sanitizedContent = rawContent
    .replaceAll("::REACTIONS::", "")
    .replaceAll("::REPLY::", "")
    .replaceAll("::ENDREPLY::", "");

  let storedPlain = sanitizedContent;
  if (typeof body.replyPreview === "string" && body.replyPreview.trim().length > 0) {
    const cleanReply = body.replyPreview
      .trim()
      .slice(0, MAX_REPLY_PREVIEW_LENGTH)
      .replaceAll("::REACTIONS::", "")
      .replaceAll("::REPLY::", "")
      .replaceAll("::ENDREPLY::", "");
    storedPlain = `::REPLY::${cleanReply}::ENDREPLY::${sanitizedContent}`;
  }

  try {
    const encryptedContent = encryptTextAtRest(storedPlain);
    const col = await getMessagesCollection();
    const doc = {
      sender: user.id,
      message_type: messageType as "text" | "sticker",
      content: encryptedContent,
      read: false,
      read_at: null,
      read_by_ip: null,
      created_at: new Date(),
    };
    const result = await col.insertOne(doc);

    void sendServerPushToPartner(user.id, messageType);

    return jsonNoStore({
      message: toClientMessage({ ...doc, _id: result.insertedId }, user.id, Boolean(user.canSeePartnerMeta)),
    });
  } catch {
    return jsonNoStore({ error: "Service unavailable" }, { status: 503 });
  }
}
