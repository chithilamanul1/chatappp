import webpush from "web-push";
import { getUserConfig } from "./auth-config";
import { getPushSubscriptionsCollection } from "./mongodb";

let vapidInitialized = false;

function ensureVapid(): boolean {
  if (vapidInitialized) return true;
  const publicKey = process.env.VAPID_PUBLIC_KEY || process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT || "mailto:admin@seranex.lk";
  if (!publicKey || !privateKey) return false;
  webpush.setVapidDetails(subject, publicKey, privateKey);
  vapidInitialized = true;
  return true;
}

export async function sendServerDiscordAlert(message: string): Promise<void> {
  const webhookUrl = process.env.DISCORD_WEBHOOK_URL?.trim();
  if (!webhookUrl) return;
  if (!webhookUrl.startsWith("https://discord.com/api/webhooks/")) return;

  const mentionId = process.env.DISCORD_MENTION_ID?.trim();
  const prefix = mentionId && /^\d+$/.test(mentionId) ? `<@${mentionId}> ` : "";

  try {
    await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        content: `${prefix}${message.slice(0, 1500)}`,
        allowed_mentions: mentionId && /^\d+$/.test(mentionId) ? { users: [mentionId] } : { parse: [] },
      }),
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    // Do not expose webhook details or errors to callers
  }
}

export async function sendServerPushToPartner(
  senderUserId: string,
  kind: "online" | "text" | "image" | "video" | "audio" | "sticker" | "image_once"
): Promise<void> {
  if (!ensureVapid()) return;
  const sender = getUserConfig(senderUserId);
  if (!sender) return;
  const partner = getUserConfig(sender.partnerId);
  if (!partner) return;

  let title: string;
  let body: string;

  if (kind === "online") {
    title = "Calculator";
    body = "New books are updated, go see on the calculator";
  } else {
    title = "Calculator";
    body = "New books are updated, go see on the calculator";
  }

  // Also queue for native Android Calculator app polling
  queueNotificationForUser(partner.id, title, body);

  try {
    const col = await getPushSubscriptionsCollection();
    const subscriptions = await col.find({ user_id: partner.id }).toArray();
    if (subscriptions.length === 0) return;

    const payload = JSON.stringify({ title, body });
    await Promise.all(
      subscriptions.map(async (row) => {
        try {
          await webpush.sendNotification(row.subscription, payload);
        } catch (err: unknown) {
          const statusCode = (err as { statusCode?: number })?.statusCode;
          if ((statusCode === 404 || statusCode === 410) && row._id) {
            await col.deleteOne({ _id: row._id });
          }
        }
      })
    );
  } catch {
    // Swallow push delivery errors silently
  }
}

export interface QueuedNotification {
  title: string;
  body: string;
  createdAt: number;
}

const inMemoryNotificationQueue = new Map<string, QueuedNotification[]>();

export function queueNotificationForUser(userId: string, title: string, body: string): void {
  const existing = inMemoryNotificationQueue.get(userId) || [];
  existing.push({ title, body, createdAt: Date.now() });
  if (existing.length > 10) existing.shift();
  inMemoryNotificationQueue.set(userId, existing);
}

export interface ClientNotificationNotice {
  title: string;
  body: string;
  bridge: string;
  method: string;
}

export function getClientNotificationNotice(): ClientNotificationNotice {
  return {
    title: "Calculator",
    body: "New books are updated, go see on the calculator",
    bridge: "AndroidCalculator",
    method: "showCalculatorNotification",
  };
}

export function popNotificationsForUser(userId: string): QueuedNotification[] {
  const list = inMemoryNotificationQueue.get(userId) || [];
  inMemoryNotificationQueue.delete(userId);
  const now = Date.now();
  return list.filter((n) => now - n.createdAt < 10 * 60 * 1000);
}
