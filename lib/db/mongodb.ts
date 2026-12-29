import { MongoClient, type Db } from "mongodb";

export class DatabaseUnavailableError extends Error {
  constructor(message = "Database service is temporarily unavailable.") {
    super(message);
    this.name = "DatabaseUnavailableError";
  }
}

export class DuplicateSlugError extends Error {
  constructor(slug: string) {
    super(`A menu with slug "${slug}" already exists.`);
    this.name = "DuplicateSlugError";
  }
}

interface MongoGlobalCache {
  clientPromise?: Promise<MongoClient>;
  indexesPromise?: Promise<void>;
  connectedUri?: string;
}

const globalForMongo = globalThis as typeof globalThis & {
  __menuSlugMongoCache?: MongoGlobalCache;
};

function getCache(): MongoGlobalCache {
  if (!globalForMongo.__menuSlugMongoCache) {
    globalForMongo.__menuSlugMongoCache = {};
  }
  return globalForMongo.__menuSlugMongoCache;
}

export function isMongoConfigured(): boolean {
  const uri = process.env.MONGODB_URI?.trim();
  return Boolean(uri && /^mongodb(\+srv)?:\/\//.test(uri));
}

export function isVercelRuntime(): boolean {
  return process.env.VERCEL === "1";
}

export function getMongoDbName(): string {
  const configured = process.env.MONGODB_DB_NAME?.trim();
  return configured || "menuslug";
}

async function connectClient(): Promise<MongoClient> {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri || !/^mongodb(\+srv)?:\/\//.test(uri)) {
    throw new DatabaseUnavailableError(
      "MONGODB_URI is not configured."
    );
  }

  const cache = getCache();
  if (cache.clientPromise && cache.connectedUri === uri) {
    return cache.clientPromise;
  }

  const client = new MongoClient(uri, {
    maxPoolSize: 5,
    minPoolSize: 0,
    maxIdleTimeMS: 30_000,
    serverSelectionTimeoutMS: 5_000,
    connectTimeoutMS: 5_000,
    socketTimeoutMS: 10_000,
    retryWrites: true,
  });

  cache.connectedUri = uri;
  cache.indexesPromise = undefined;
  cache.clientPromise = client.connect().catch((err: unknown) => {
    cache.clientPromise = undefined;
    cache.connectedUri = undefined;
    console.error("MongoDB Atlas connection failed:", err instanceof Error ? err.message : err);
    throw new DatabaseUnavailableError();
  });

  return cache.clientPromise;
}

async function ensureIndexes(db: Db): Promise<void> {
  const cache = getCache();
  if (cache.indexesPromise) {
    return cache.indexesPromise;
  }

  cache.indexesPromise = Promise.all([
    db.collection("menus").createIndex({ slug: 1 }, { unique: true, name: "uniq_menu_slug" }),
    db
      .collection("menus")
      .createIndex({ status: 1, updatedAt: -1 }, { name: "idx_menus_status_updated" }),
    db.collection("menus").createIndex({ driveFileId: 1 }, { name: "idx_menus_drive_id" }),
    db.collection("logos").createIndex({ sha256: 1 }, { unique: true, name: "uniq_logo_sha256" }),
    db.collection("templates").createIndex({ updatedAt: -1 }, { name: "idx_templates_updated" }),
    db
      .collection("rateLimits")
      .createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0, name: "ttl_rate_limits" }),
  ])
    .then(() => undefined)
    .catch((err: unknown) => {
      // Reset so subsequent requests retry index initialization after a transient error
      cache.indexesPromise = undefined;
      console.error("MongoDB index initialization failed:", err instanceof Error ? err.message : err);
      throw new DatabaseUnavailableError();
    });

  return cache.indexesPromise;
}

export async function getMongoDb(): Promise<Db> {
  const client = await connectClient();
  const db = client.db(getMongoDbName());
  await ensureIndexes(db);
  return db;
}

export async function pingMongo(): Promise<{
  ok: boolean;
  mode: "mongodb" | "local-json" | "unconfigured";
  latencyMs?: number;
}> {
  if (!isMongoConfigured()) {
    return {
      ok: !isVercelRuntime(),
      mode: isVercelRuntime() ? "unconfigured" : "local-json",
    };
  }

  const start = Date.now();
  try {
    const db = await getMongoDb();
    await db.command({ ping: 1 });
    return { ok: true, mode: "mongodb", latencyMs: Date.now() - start };
  } catch {
    return { ok: false, mode: "mongodb" };
  }
}

export function isDuplicateKeyError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  return (error as { code?: number }).code === 11000;
}
