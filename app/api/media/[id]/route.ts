import { getUserConfig } from "@/lib/auth-config";
import {
  deleteGridFsFile,
  downloadBufferFromGridFS,
  extractGridFsId,
  splitReactions,
} from "@/lib/messages-helper";
import { getMessagesCollection, parseObjectId } from "@/lib/mongodb";
import {
  applyNoStoreHeaders,
  decryptBufferAtRest,
  decryptTextAtRest,
  getSessionFromRequest,
  jsonNoStore,
} from "@/lib/security";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = getSessionFromRequest(request);
  if (!session || session.stage !== "chat") {
    return jsonNoStore({ error: "Unauthorized" }, { status: 401 });
  }

  const user = getUserConfig(session.uid);
  if (!user) {
    return jsonNoStore({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const objectId = parseObjectId(id);
  if (!objectId) {
    return jsonNoStore({ error: "Invalid media id" }, { status: 400 });
  }

  const url = new URL(request.url);
  const consumeOnce = url.searchParams.get("once") === "1";

  try {
    const col = await getMessagesCollection();
    const existing = await col.findOne({
      _id: objectId,
      sender: { $in: [user.id, user.partnerId] },
    });

    if (!existing || !["image", "video", "audio", "image_once"].includes(existing.message_type)) {
      return jsonNoStore({ error: "Not found" }, { status: 404 });
    }

    // View-once photos can only be opened by the recipient with explicit ?once=1
    if (existing.message_type === "image_once") {
      if (existing.sender === user.id || !consumeOnce) {
        return jsonNoStore({ error: "Forbidden" }, { status: 403 });
      }
    }

    const decryptedRef = decryptTextAtRest(existing.content || "");
    const { base } = splitReactions(decryptedRef);
    const gridFsId = extractGridFsId(base);
    if (!gridFsId) {
      return jsonNoStore({ error: "Media unavailable" }, { status: 404 });
    }

    const downloaded = await downloadBufferFromGridFS(gridFsId);
    if (!downloaded) {
      return jsonNoStore({ error: "Media unavailable" }, { status: 404 });
    }

    const plainBuffer = downloaded.encrypted
      ? decryptBufferAtRest(downloaded.buffer)
      : downloaded.buffer;

    // Immediately destroy view-once message & GridFS file
    if (existing.message_type === "image_once") {
      await col.deleteOne({ _id: objectId });
      await deleteGridFsFile(gridFsId);
    }

    const safeMime = /^(image\/(jpeg|png|gif|webp)|video\/(mp4|webm)|audio\/(webm|mp4|ogg|mpeg))$/i.test(
      downloaded.contentType.split(";")[0].trim()
    )
      ? downloaded.contentType.split(";")[0].trim()
      : "application/octet-stream";

    const response = new Response(new Uint8Array(plainBuffer), {
      status: 200,
      headers: {
        "Content-Type": safeMime,
        "Content-Disposition": "inline",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'",
      },
    });
    return applyNoStoreHeaders(response);
  } catch {
    return jsonNoStore({ error: "Service unavailable" }, { status: 503 });
  }
}
