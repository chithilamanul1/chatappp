import { getUserConfig } from "@/lib/auth-config";
import {
  deleteGridFsFile,
  MEDIA_REF_PREFIX,
  toClientMessage,
  uploadBufferToGridFS,
} from "@/lib/messages-helper";
import { getMessagesCollection } from "@/lib/mongodb";
import { sendServerPushToPartner } from "@/lib/notifications";
import {
  checkSameOrigin,
  detectAllowedMediaType,
  encryptBufferAtRest,
  encryptTextAtRest,
  getSessionFromRequest,
  jsonNoStore,
  rateLimit,
  safeRandomId,
  verifyCsrfHeader,
} from "@/lib/security";

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB limit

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

  const limit = rateLimit(`upload:${user.id}`, { maxAttempts: 20, windowMs: 60 * 1000 });
  if (!limit.allowed) {
    return jsonNoStore({ error: "Upload rate limit exceeded" }, { status: 429 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return jsonNoStore({ error: "Invalid upload payload" }, { status: 400 });
  }

  const file = formData.get("file");
  const requestedType = String(formData.get("type") || "image");
  const viewOnce = String(formData.get("viewOnce") || "false") === "true";

  if (!(file instanceof File)) {
    return jsonNoStore({ error: "No file provided" }, { status: 400 });
  }

  if (file.size === 0 || file.size > MAX_UPLOAD_BYTES) {
    return jsonNoStore({ error: "File must be between 1 byte and 10 MB" }, { status: 400 });
  }

  const rawBuffer = Buffer.from(await file.arrayBuffer());
  const detected = detectAllowedMediaType(rawBuffer, file.type || "");
  if (!detected) {
    return jsonNoStore({ error: "Unsupported or invalid file format" }, { status: 400 });
  }

  let messageType: "image" | "video" | "audio" | "image_once";
  if (requestedType === "audio" && detected.category === "audio") {
    messageType = "audio";
  } else if (detected.category === "video") {
    messageType = "video";
  } else if (detected.category === "image") {
    messageType = viewOnce ? "image_once" : "image";
  } else {
    return jsonNoStore({ error: "File type mismatch" }, { status: 400 });
  }

  try {
    // Encrypt raw media bytes with AES-256-GCM before persisting in MongoDB GridFS
    const encryptedBytes = encryptBufferAtRest(rawBuffer);
    const filename = `${safeRandomId()}.${detected.ext}`;
    const fileId = await uploadBufferToGridFS(encryptedBytes, filename, detected.mime, user.room);

    try {
      const col = await getMessagesCollection();
      const doc = {
        sender: user.id,
        message_type: messageType,
        content: encryptTextAtRest(`${MEDIA_REF_PREFIX}${fileId.toHexString()}`),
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
      await deleteGridFsFile(fileId);
      return jsonNoStore({ error: "Failed to save message" }, { status: 500 });
    }
  } catch {
    return jsonNoStore({ error: "Service unavailable" }, { status: 503 });
  }
}
