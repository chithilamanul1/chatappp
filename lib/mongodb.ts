import crypto from "crypto";
import fs from "fs";
import path from "path";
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

function getMongoUri(): string | null {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    return null;
  }
  if (!uri.startsWith("mongodb://") && !uri.startsWith("mongodb+srv://")) {
    return null;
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
  const uri = getMongoUri();
  if (!uri) {
    throw new Error("MONGODB_URI is not configured.");
  }
  if (!globalForMongo.__mongoClientPromise) {
    const client = new MongoClient(uri, {
      maxPoolSize: 10,
      minPoolSize: 0,
      serverSelectionTimeoutMS: 2000,
      connectTimeoutMS: 2000,
      socketTimeoutMS: 10000,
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

// --- Resilient Local Persistent Store Fallback ---
const DATA_DIR = process.env.DATA_DIR || path.join(process.cwd(), ".data");

function matchesFilter(doc: any, filter?: any): boolean {
  if (!filter || Object.keys(filter).length === 0) return true;
  for (const key of Object.keys(filter)) {
    const val = filter[key];
    if (key === "$or" && Array.isArray(val)) {
      if (!val.some((sub) => matchesFilter(doc, sub))) return false;
      continue;
    }
    const docVal = doc[key];
    if (val !== null && typeof val === "object" && !Array.isArray(val) && !(val instanceof ObjectId) && !(val instanceof Date)) {
      if ("$in" in val && Array.isArray(val.$in)) {
        const matchesIn = val.$in.some((item: any) => {
          if (docVal instanceof ObjectId && item instanceof ObjectId) return docVal.equals(item);
          if (docVal instanceof ObjectId) return docVal.toHexString() === String(item);
          return docVal === item;
        });
        if (!matchesIn) return false;
        continue;
      }
      if ("$lt" in val) {
        if (!(docVal < val.$lt)) return false;
        continue;
      }
      if ("$gt" in val) {
        if (!(docVal > val.$gt)) return false;
        continue;
      }
      if ("$exists" in val) {
        const exists = docVal !== undefined;
        if (exists !== Boolean(val.$exists)) return false;
        continue;
      }
    }
    if (docVal instanceof ObjectId && val instanceof ObjectId) {
      if (!docVal.equals(val)) return false;
      continue;
    }
    if (docVal instanceof ObjectId && typeof val === "string") {
      if (docVal.toHexString() !== val) return false;
      continue;
    }
    if (docVal !== val) return false;
  }
  return true;
}

function applyUpdate(doc: any, update: any): any {
  if (!update || typeof update !== "object") return doc;
  const updated = { ...doc };
  if (update.$set && typeof update.$set === "object") {
    Object.assign(updated, update.$set);
  }
  if (update.$addToSet && typeof update.$addToSet === "object") {
    for (const [k, v] of Object.entries(update.$addToSet)) {
      const arr = Array.isArray(updated[k]) ? [...updated[k]] : [];
      if (!arr.includes(v)) arr.push(v);
      updated[k] = arr;
    }
  }
  if (update.$pull && typeof update.$pull === "object") {
    for (const [k, v] of Object.entries(update.$pull)) {
      if (Array.isArray(updated[k])) {
        updated[k] = updated[k].filter((item: any) => item !== v);
      }
    }
  }
  return updated;
}

class LocalFallbackCollection<T extends { _id?: any }> {
  private name: string;
  private filePath: string;
  private docs: T[] = [];
  private loaded = false;

  constructor(name: string) {
    this.name = name;
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    } catch {}
    this.filePath = path.join(DATA_DIR, `${name}.json`);
    this.load();
  }

  private load() {
    if (this.loaded) return;
    try {
      if (fs.existsSync(this.filePath)) {
        const raw = fs.readFileSync(this.filePath, "utf8");
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          this.docs = parsed.map((d) => {
            if (d._id && typeof d._id === "string") {
              try { d._id = new ObjectId(d._id); } catch {}
            }
            if (d.created_at) d.created_at = new Date(d.created_at);
            if (d.read_at) d.read_at = new Date(d.read_at);
            if (d.createdAt) d.createdAt = new Date(d.createdAt);
            if (d.updatedAt) d.updatedAt = new Date(d.updatedAt);
            if (d.lastSeen) d.lastSeen = new Date(d.lastSeen);
            if (d.expiresAt) d.expiresAt = new Date(d.expiresAt);
            return d;
          });
        }
      }
    } catch {}
    this.loaded = true;
  }

  private save() {
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.writeFileSync(this.filePath, JSON.stringify(this.docs), "utf8");
    } catch {}
  }

  find(filter: any = {}) {
    this.load();
    let result = this.docs.filter((d) => matchesFilter(d, filter));
    return {
      sort: (sorter: Record<string, 1 | -1>) => {
        const [sortKey, sortDir] = Object.entries(sorter)[0] || [];
        if (sortKey) {
          result.sort((a: any, b: any) => {
            const va = a[sortKey];
            const vb = b[sortKey];
            if (va < vb) return sortDir === 1 ? -1 : 1;
            if (va > vb) return sortDir === 1 ? 1 : -1;
            return 0;
          });
        }
        return {
          limit: (n: number) => ({
            toArray: async () => result.slice(0, n),
          }),
          toArray: async () => result,
        };
      },
      limit: (n: number) => ({
        toArray: async () => result.slice(0, n),
      }),
      toArray: async () => result,
    };
  }

  async findOne(filter: any): Promise<T | null> {
    this.load();
    return this.docs.find((d) => matchesFilter(d, filter)) || null;
  }

  async insertOne(doc: T): Promise<{ insertedId: ObjectId }> {
    this.load();
    const inserted = { ...doc };
    if (!inserted._id) {
      inserted._id = new ObjectId();
    }
    this.docs.push(inserted);
    this.save();
    return { insertedId: inserted._id };
  }

  async insertMany(docs: T[]): Promise<{ insertedIds: Record<number, ObjectId> }> {
    this.load();
    const ids: Record<number, ObjectId> = {};
    docs.forEach((d, i) => {
      if (!d._id) d._id = new ObjectId();
      this.docs.push({ ...d });
      ids[i] = d._id;
    });
    this.save();
    return { insertedIds: ids };
  }

  async updateOne(filter: any, update: any, options?: { upsert?: boolean }): Promise<{ matchedCount: number; modifiedCount: number }> {
    this.load();
    const idx = this.docs.findIndex((d) => matchesFilter(d, filter));
    if (idx !== -1) {
      this.docs[idx] = applyUpdate(this.docs[idx], update);
      this.save();
      return { matchedCount: 1, modifiedCount: 1 };
    }
    if (options?.upsert) {
      let newDoc: any = {};
      if (update.$setOnInsert) Object.assign(newDoc, update.$setOnInsert);
      newDoc = applyUpdate(newDoc, update);
      if (!newDoc._id) newDoc._id = filter._id || new ObjectId();
      for (const [k, v] of Object.entries(filter)) {
        if (!k.startsWith("$") && !(v !== null && typeof v === "object")) {
          newDoc[k] = v;
        }
      }
      this.docs.push(newDoc);
      this.save();
      return { matchedCount: 0, modifiedCount: 1 };
    }
    return { matchedCount: 0, modifiedCount: 0 };
  }

  async updateMany(filter: any, update: any): Promise<{ matchedCount: number; modifiedCount: number }> {
    this.load();
    let count = 0;
    this.docs = this.docs.map((d) => {
      if (matchesFilter(d, filter)) {
        count++;
        return applyUpdate(d, update);
      }
      return d;
    });
    if (count > 0) this.save();
    return { matchedCount: count, modifiedCount: count };
  }

  async deleteOne(filter: any): Promise<{ deletedCount: number }> {
    this.load();
    const idx = this.docs.findIndex((d) => matchesFilter(d, filter));
    if (idx !== -1) {
      this.docs.splice(idx, 1);
      this.save();
      return { deletedCount: 1 };
    }
    return { deletedCount: 0 };
  }

  async deleteMany(filter: any): Promise<{ deletedCount: number }> {
    this.load();
    const before = this.docs.length;
    this.docs = this.docs.filter((d) => !matchesFilter(d, filter));
    const deletedCount = before - this.docs.length;
    if (deletedCount > 0) this.save();
    return { deletedCount };
  }

  async countDocuments(filter: any = {}): Promise<number> {
    this.load();
    return this.docs.filter((d) => matchesFilter(d, filter)).length;
  }

  async createIndex(): Promise<string> {
    return "ok";
  }
}

const fallbackStores = new Map<string, LocalFallbackCollection<any>>();

export function getLocalCollection<T extends { _id?: any }>(name: string): LocalFallbackCollection<T> {
  let col = fallbackStores.get(name);
  if (!col) {
    col = new LocalFallbackCollection<T>(name);
    fallbackStores.set(name, col);
  }
  return col;
}

export async function getUsersCollection(): Promise<Collection<UserDoc>> {
  try {
    const db = await getDb();
    return db.collection<UserDoc>("users");
  } catch {
    return getLocalCollection<UserDoc>("users") as unknown as Collection<UserDoc>;
  }
}

export async function getRoomsCollection(): Promise<Collection<RoomDoc>> {
  try {
    const db = await getDb();
    return db.collection<RoomDoc>("rooms");
  } catch {
    return getLocalCollection<RoomDoc>("rooms") as unknown as Collection<RoomDoc>;
  }
}

export async function getMessagesCollection(): Promise<Collection<MessageDoc>> {
  try {
    const db = await getDb();
    return db.collection<MessageDoc>("messages");
  } catch {
    return getLocalCollection<MessageDoc>("messages") as unknown as Collection<MessageDoc>;
  }
}

export async function getPushSubscriptionsCollection(): Promise<Collection<PushSubscriptionDoc>> {
  try {
    const db = await getDb();
    return db.collection<PushSubscriptionDoc>("push_subscriptions");
  } catch {
    return getLocalCollection<PushSubscriptionDoc>("push_subscriptions") as unknown as Collection<PushSubscriptionDoc>;
  }
}

export async function getPresenceCollection(): Promise<Collection<PresenceDoc>> {
  try {
    const db = await getDb();
    return db.collection<PresenceDoc>("presence");
  } catch {
    return getLocalCollection<PresenceDoc>("presence") as unknown as Collection<PresenceDoc>;
  }
}

export async function getSignalsCollection(): Promise<Collection<SignalDoc>> {
  try {
    const db = await getDb();
    return db.collection<SignalDoc>("signals");
  } catch {
    return getLocalCollection<SignalDoc>("signals") as unknown as Collection<SignalDoc>;
  }
}

export async function getRateLimitsCollection(): Promise<Collection<RateLimitDoc>> {
  try {
    const db = await getDb();
    return db.collection<RateLimitDoc>("rate_limits");
  } catch {
    return getLocalCollection<RateLimitDoc>("rate_limits") as unknown as Collection<RateLimitDoc>;
  }
}

export async function getMediaBucket(): Promise<GridFSBucket> {
  try {
    const db = await getDb();
    return new GridFSBucket(db, { bucketName: MEDIA_BUCKET_NAME });
  } catch {
    const MEDIA_DIR = path.join(DATA_DIR, "media");
    try { fs.mkdirSync(MEDIA_DIR, { recursive: true }); } catch {}
    return {
      openUploadStream: (filename: string) => {
        const id = new ObjectId();
        const stream = fs.createWriteStream(path.join(MEDIA_DIR, id.toHexString()));
        (stream as any).id = id;
        return stream as any;
      },
      openDownloadStream: (id: ObjectId) => {
        return fs.createReadStream(path.join(MEDIA_DIR, id.toHexString())) as any;
      },
      delete: async (id: ObjectId) => {
        try { fs.unlinkSync(path.join(MEDIA_DIR, id.toHexString())); } catch {}
      },
    } as unknown as GridFSBucket;
  }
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
