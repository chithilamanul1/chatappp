import { Readable } from "stream";
import { ObjectId } from "mongodb";
import { getMediaBucket, getMessagesCollection, MessageDoc, parseObjectId } from "./mongodb";
import {
  ALLOWED_REACTION_EMOJIS,
  decryptTextAtRest,
  isSafeMediaUrl,
} from "./security";

export const MEDIA_REF_PREFIX = "gridfs:";
const REACTION_MARKER = "::REACTIONS::";
const REPLY_PREFIX = "::REPLY::";
const REPLY_END = "::ENDREPLY::";

export interface ClientSafeMessage {
  id: string;
  isMe: boolean;
  message_type: "text" | "image" | "video" | "audio" | "sticker" | "image_once";
  text?: string;
  replyPreview?: string | null;
  mediaUrl?: string | null;
  reactions: Record<string, number> | null;
  read: boolean;
  read_at: string | null;
  read_by_ip: string | null;
  created_at: string;
}

export function splitReactions(decrypted: string): {
  base: string;
  reactions: Record<string, number> | null;
} {
  const idx = decrypted.lastIndexOf(REACTION_MARKER);
  if (idx === -1) return { base: decrypted, reactions: null };
  const base = decrypted.slice(0, idx);
  const rawReactions = decrypted.slice(idx + REACTION_MARKER.length);
  try {
    const parsed = JSON.parse(rawReactions) as Record<string, unknown>;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { base, reactions: null };
    }
    const clean: Record<string, number> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (ALLOWED_REACTION_EMOJIS.has(k) && typeof v === "number" && Number.isFinite(v) && v > 0) {
        clean[k] = Math.min(Math.floor(v), 999);
      }
    }
    return { base, reactions: Object.keys(clean).length > 0 ? clean : null };
  } catch {
    return { base, reactions: null };
  }
}

export function joinReactions(base: string, reactions: Record<string, number>): string {
  const entries = Object.entries(reactions).filter(
    ([emoji, count]) => ALLOWED_REACTION_EMOJIS.has(emoji) && count > 0
  );
  if (entries.length === 0) return base;
  return `${base}${REACTION_MARKER}${JSON.stringify(Object.fromEntries(entries))}`;
}

export function extractReply(base: string): { replyPreview: string | null; body: string } {
  if (!base.startsWith(REPLY_PREFIX)) {
    return { replyPreview: null, body: base };
  }
  const endIdx = base.indexOf(REPLY_END);
  if (endIdx === -1) {
    return { replyPreview: null, body: base };
  }
  const replyPreview = base.slice(REPLY_PREFIX.length, endIdx).slice(0, 120);
  const body = base.slice(endIdx + REPLY_END.length);
  return { replyPreview, body };
}

export function extractGridFsId(decryptedBase: string): ObjectId | null {
  if (!decryptedBase.startsWith(MEDIA_REF_PREFIX)) return null;
  const rawId = decryptedBase.slice(MEDIA_REF_PREFIX.length).trim();
  return parseObjectId(rawId);
}

export function toClientMessage(
  row: MessageDoc,
  currentUserId: string,
  canSeePartnerMeta: boolean
): ClientSafeMessage {
  const id = row._id ? row._id.toHexString() : "";
  const isMe = row.sender === currentUserId;
  const decrypted = decryptTextAtRest(row.content || "");
  const { base, reactions } = splitReactions(decrypted);

  const safeBase: ClientSafeMessage = {
    id,
    isMe,
    message_type: row.message_type,
    reactions,
    read: Boolean(row.read),
    read_at: row.read_at ? new Date(row.read_at).toISOString() : null,
    read_by_ip: canSeePartnerMeta ? row.read_by_ip || null : null,
    created_at: new Date(row.created_at).toISOString(),
  };

  if (row.message_type === "text") {
    const { replyPreview, body } = extractReply(base);
    safeBase.replyPreview = replyPreview;
    safeBase.text = body;
  } else if (row.message_type === "sticker") {
    const { replyPreview, body } = extractReply(base);
    safeBase.replyPreview = replyPreview;
    safeBase.mediaUrl = isSafeMediaUrl(body) ? body : null;
  } else if (row.message_type === "image_once") {
    // Never expose view-once media URL until explicitly requested by recipient
    safeBase.mediaUrl = null;
  } else if (row.message_type === "image" || row.message_type === "video" || row.message_type === "audio") {
    safeBase.mediaUrl = id ? `/api/media/${encodeURIComponent(id)}` : null;
  }

  return safeBase;
}

export async function uploadBufferToGridFS(
  buffer: Buffer,
  filename: string,
  mimeType: string,
  room: string
): Promise<ObjectId> {
  const bucket = await getMediaBucket();
  return new Promise((resolve, reject) => {
    const uploadStream = bucket.openUploadStream(filename, {
      metadata: {
        contentType: mimeType,
        room,
        encrypted: true,
        createdAt: new Date(),
      },
    });
    Readable.from(buffer)
      .pipe(uploadStream)
      .on("error", reject)
      .on("finish", () => resolve(uploadStream.id));
  });
}

export async function downloadBufferFromGridFS(
  fileId: ObjectId
): Promise<{ buffer: Buffer; contentType: string; encrypted: boolean } | null> {
  const bucket = await getMediaBucket();
  const files = await bucket.find({ _id: fileId }).limit(1).toArray();
  if (files.length === 0) return null;

  const meta = (files[0].metadata || {}) as { contentType?: string; encrypted?: boolean };
  const contentType =
    typeof meta.contentType === "string" ? meta.contentType : "application/octet-stream";
  const encrypted = Boolean(meta.encrypted);

  const chunks: Buffer[] = [];
  await new Promise<void>((resolve, reject) => {
    bucket
      .openDownloadStream(fileId)
      .on("data", (chunk: Buffer) => chunks.push(chunk))
      .on("error", reject)
      .on("end", () => resolve());
  });

  return { buffer: Buffer.concat(chunks), contentType, encrypted };
}

export async function deleteGridFsFile(fileId: ObjectId): Promise<void> {
  try {
    const bucket = await getMediaBucket();
    await bucket.delete(fileId);
  } catch {
    // Best-effort deletion (file may already be gone)
  }
}

export async function deleteStorageFilesForMessages(
  rows: Pick<MessageDoc, "message_type" | "content">[]
): Promise<void> {
  const ids: ObjectId[] = [];
  for (const row of rows) {
    if (!["image", "video", "audio", "image_once"].includes(row.message_type)) continue;
    const decrypted = decryptTextAtRest(row.content || "");
    const { base } = splitReactions(decrypted);
    const gridFsId = extractGridFsId(base);
    if (gridFsId) ids.push(gridFsId);
  }
  await Promise.all(ids.map((id) => deleteGridFsFile(id)));
}

export async function wipeConversation(userId: string, partnerId: string): Promise<number> {
  const messages = await getMessagesCollection();
  const rows = await messages
    .find(
      { sender: { $in: [userId, partnerId] } },
      { projection: { message_type: 1, content: 1 } }
    )
    .toArray();

  if (rows.length > 0) {
    await deleteStorageFilesForMessages(rows);
  }

  const result = await messages.deleteMany({ sender: { $in: [userId, partnerId] } });
  return result.deletedCount || 0;
}
