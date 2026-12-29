import { getPresenceCollection, getSignalsCollection } from "./mongodb";

const PRESENCE_TTL_MS = 35_000;
const SIGNAL_TTL_MS = 30_000;
const PRESENCE_RETENTION_MS = 10 * 60 * 1000;

export async function updatePresence(
  room: string,
  userId: string,
  options: { ip?: string; isTyping?: boolean }
): Promise<{ cameOnline: boolean; shouldSendDiscordAlert: boolean }> {
  const col = await getPresenceCollection();
  const key = `${room}:${userId}`;
  const now = new Date();
  const existing = await col.findOne({ _id: key });

  const wasOnline = existing
    ? now.getTime() - new Date(existing.lastSeen).getTime() < PRESENCE_TTL_MS
    : false;
  const shouldSendDiscordAlert =
    !wasOnline &&
    (!existing?.wasAlertedAt || now.getTime() - new Date(existing.wasAlertedAt).getTime() > 60_000);

  const typingUntil =
    options.isTyping === true
      ? new Date(now.getTime() + 4_000)
      : options.isTyping === false
      ? new Date(0)
      : existing?.typingUntil || new Date(0);

  await col.updateOne(
    { _id: key },
    {
      $set: {
        room,
        userId,
        lastSeen: now,
        typingUntil,
        ip: options.ip || existing?.ip || "unknown",
        wasAlertedAt: shouldSendDiscordAlert ? now : existing?.wasAlertedAt || null,
        expiresAt: new Date(now.getTime() + PRESENCE_RETENTION_MS),
      },
    },
    { upsert: true }
  );

  return { cameOnline: !wasOnline, shouldSendDiscordAlert };
}

export async function getPartnerPresence(room: string, partnerId: string) {
  const col = await getPresenceCollection();
  const entry = await col.findOne({ _id: `${room}:${partnerId}` });
  const now = Date.now();
  if (!entry || now - new Date(entry.lastSeen).getTime() >= PRESENCE_TTL_MS) {
    return { online: false, typing: false, ip: null as string | null };
  }
  return {
    online: true,
    typing: new Date(entry.typingUntil).getTime() > now,
    ip: entry.ip,
  };
}

export async function enqueueSignal(event: {
  room: string;
  from: string;
  to: string;
  type: "offer" | "answer" | "ice-candidate" | "end-call";
  payload: unknown;
}): Promise<void> {
  const col = await getSignalsCollection();
  const now = new Date();
  await col.insertOne({
    room: event.room,
    from: event.from,
    to: event.to,
    type: event.type,
    payload: event.payload,
    createdAt: now,
    expiresAt: new Date(now.getTime() + SIGNAL_TTL_MS),
  });
}

export async function consumeSignals(room: string, userId: string) {
  const col = await getSignalsCollection();
  const cutoff = new Date(Date.now() - SIGNAL_TTL_MS);
  const docs = await col
    .find({ room, to: userId, createdAt: { $gte: cutoff } })
    .sort({ createdAt: 1 })
    .limit(50)
    .toArray();

  if (docs.length > 0) {
    const ids = docs.map((d) => d._id).filter((id): id is NonNullable<typeof id> => Boolean(id));
    await col.deleteMany({ _id: { $in: ids } });
  }

  return docs.map((d) => ({
    id: d._id ? d._id.toHexString() : "",
    type: d.type,
    payload: d.payload,
  }));
}
