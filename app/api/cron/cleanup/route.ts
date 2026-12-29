import { deleteStorageFilesForMessages } from "@/lib/messages-helper";
import { getMessagesCollection } from "@/lib/mongodb";
import { jsonNoStore, timingSafeEqualString } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  if (!cronSecret || cronSecret.length < 16) {
    return jsonNoStore({ error: "Cron secret not configured" }, { status: 503 });
  }

  const authHeader = request.headers.get("authorization") || "";
  if (!timingSafeEqualString(authHeader, `Bearer ${cronSecret}`)) {
    return jsonNoStore({ error: "Unauthorized" }, { status: 401 });
  }

  const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);

  try {
    const col = await getMessagesCollection();
    const expiredMessages = await col
      .find(
        { created_at: { $lt: twoHoursAgo } },
        { projection: { _id: 1, message_type: 1, content: 1 } }
      )
      .toArray();

    if (expiredMessages.length > 0) {
      await deleteStorageFilesForMessages(expiredMessages);
      const ids = expiredMessages.map((m) => m._id).filter((id): id is NonNullable<typeof id> => Boolean(id));
      await col.deleteMany({ _id: { $in: ids } });
    }

    return jsonNoStore({ success: true, deletedCount: expiredMessages.length });
  } catch {
    return jsonNoStore({ error: "Service unavailable" }, { status: 503 });
  }
}
