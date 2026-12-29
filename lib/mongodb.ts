import crypto from "crypto";
import { Collection, Db, GridFSBucket, MongoClient, ObjectId } from "mongodb";

export interface MessageDoc {
  _id?: ObjectId;
  sender: string;
  message_type: "text" | "image" | "video" | "audio" | "sticker" | "image_once";
  content: string;
  read: boolean;
  read_at: Date | null;
  read_by_ip: string | null;
  created_at: Date;
}

export interface PushSubscriptionDoc {
  _id?: ObjectId;
  user_id: string;
  subscription: {
    endpoint: string;
    keys: {
      p256dh: string;
      auth: string;
    };
  };
  created_at: Date;
}

export interface PresenceDoc {
  _id: string; // `${room}:${userId}`
  room: string;
  userId: string;
  lastSeen: Date;
  typingUntil: Date;
  ip: string;
  wasAlertedAt: Date | null;
  expiresAt: Date;
}

export interface SignalDoc {
  _id?: ObjectId;
  room: string;
  from: string;
  to: string;
  type: "offer" | "answer" | "ice-candidate" | "end-call";
  payload: unknown;
  createdAt: Date;
  expiresAt: Date;
}

export interface RateLimitDoc {
  _id: string;
  count: number;
  resetAt: Date;
  lockedUntil: Date | null;
  expiresAt: Date;
}

export interface UserDoc {
  _id?: ObjectId;
  id: string;
  partnerId: string;
  room: string;
  passwordHash: string;
  altPasswordHashes?: string[];
  duressPasswordHash?: string;
  unlockPasswordHash?: string;
  lockOnHide?: boolean;
  requiresThemeGate?: boolean;
  themeGateColor?: string;
  themeGateMinHoldMs?: number;
  decoyUnlockHash?: string;
  isDisguised?: boolean;
  displayName?: string;
  partnerInitials?: string;
  countdownTarget?: string;
  canSeePartnerMeta?: boolean;
  alertOnOnline?: boolean;
  alertLabel?: string;
  isAdmin?: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface RoomDoc {
  _id?: ObjectId;
  id: string;
  name: string;
  description?: string;
  members: string[];
  createdAt: Date;
}

const DEFAULT_DB_NAME = "secret_chat";
export const MEDIA_BUCKET_NAME = "chat_media";

const globalForMongo = globalThis as unknown as {
  __mongoClientPromise?: Promise<MongoClient>;
  __mongoIndexesPromise?: Promise<void>;
};

function getMongoUri(): string {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    throw new Error("MONGODB_URI is not configured.");
  }
  if (!uri.startsWith("mongodb://") && !uri.startsWith("mongodb+srv://")) {
    throw new Error("MONGODB_URI must start with mongodb:// or mongodb+srv://");
  }
  return uri;
}

function getDbName(): string {
  const configured = process.env.MONGODB_DB?.trim();
  if (configured && /^[a-zA-Z0-9_-]{1,64}$/.test(configured)) {
    return configured;
  }
  return DEFAULT_DB_NAME;
}

export async function getMongoClient(): Promise<MongoClient> {
  if (!globalForMongo.__mongoClientPromise) {
    const client = new MongoClient(getMongoUri(), {
      maxPoolSize: 10,
      minPoolSize: 0,
      serverSelectionTimeoutMS: 5000,
      connectTimeoutMS: 5000,
      socketTimeoutMS: 15000,
      retryWrites: true,
    });
    globalForMongo.__mongoClientPromise = client.connect().catch((err) => {
      globalForMongo.__mongoClientPromise = undefined;
      throw err;
    });
  }
  return globalForMongo.__mongoClientPromise;
}

export async function getDb(): Promise<Db> {
  const client = await getMongoClient();
  const db = client.db(getDbName());
  if (!globalForMongo.__mongoIndexesPromise) {
    globalForMongo.__mongoIndexesPromise = ensureIndexes(db).catch(() => {
      globalForMongo.__mongoIndexesPromise = undefined;
    });
  }
  await globalForMongo.__mongoIndexesPromise;
  return db;
}

async function ensureIndexes(db: Db): Promise<void> {
  await Promise.all([
    db.collection<MessageDoc>("messages").createIndex({ sender: 1, created_at: 1 }),
    db.collection<MessageDoc>("messages").createIndex({ created_at: 1 }),
    db.collection<PushSubscriptionDoc>("push_subscriptions").createIndex({ user_id: 1 }),
    db.collection<PresenceDoc>("presence").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    db.collection<SignalDoc>("signals").createIndex({ room: 1, to: 1, createdAt: 1 }),
    db.collection<SignalDoc>("signals").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    db.collection<RateLimitDoc>("rate_limits").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    db.collection<UserDoc>("users").createIndex({ id: 1 }, { unique: true }),
    db.collection<RoomDoc>("rooms").createIndex({ id: 1 }, { unique: true }),
  ]);
}

export async function getUsersCollection(): Promise<Collection<UserDoc>> {
  const db = await getDb();
  return db.collection<UserDoc>("users");
}

export async function getRoomsCollection(): Promise<Collection<RoomDoc>> {
  const db = await getDb();
  return db.collection<RoomDoc>("rooms");
}

export async function getMessagesCollection(): Promise<Collection<MessageDoc>> {
  const db = await getDb();
  return db.collection<MessageDoc>("messages");
}

export async function getPushSubscriptionsCollection(): Promise<Collection<PushSubscriptionDoc>> {
  const db = await getDb();
  return db.collection<PushSubscriptionDoc>("push_subscriptions");
}

export async function getPresenceCollection(): Promise<Collection<PresenceDoc>> {
  const db = await getDb();
  return db.collection<PresenceDoc>("presence");
}

export async function getSignalsCollection(): Promise<Collection<SignalDoc>> {
  const db = await getDb();
  return db.collection<SignalDoc>("signals");
}

export async function getRateLimitsCollection(): Promise<Collection<RateLimitDoc>> {
  const db = await getDb();
  return db.collection<RateLimitDoc>("rate_limits");
}

export async function getMediaBucket(): Promise<GridFSBucket> {
  const db = await getDb();
  return new GridFSBucket(db, { bucketName: MEDIA_BUCKET_NAME });
}

export function parseObjectId(id: string): ObjectId | null {
  if (typeof id !== "string" || !/^[a-fA-F0-9]{24}$/.test(id)) {
    return null;
  }
  try {
    return new ObjectId(id);
  } catch {
    return null;
  }
}

export function hashKeyForStorage(key: string): string {
  return crypto.createHash("sha256").update(key).digest("hex");
}
