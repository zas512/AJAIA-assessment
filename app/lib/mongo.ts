import { MongoClient, type Db } from "mongodb";

const cache = globalThis as typeof globalThis & {
  ajaiaMongo?: { uri: string; client: MongoClient; db: Db };
};
const indexSetup = new WeakMap<Db, Promise<string[]>>();

export function database() {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) throw new Error("MongoDB is not configured");
  const name = process.env.MONGODB_DB || "ajaia";

  if (cache.ajaiaMongo?.uri !== uri) {
    const client = new MongoClient(uri, { serverSelectionTimeoutMS: 4000 });
    void cache.ajaiaMongo?.client.close().catch(() => {});
    cache.ajaiaMongo = { uri, client, db: client.db(name) };
  } else if (cache.ajaiaMongo.db?.databaseName !== name) {
    cache.ajaiaMongo.db = cache.ajaiaMongo.client.db(name);
  }

  return cache.ajaiaMongo.db;
}

export function ensureDatabaseIndexes(db = database()) {
  const existing = indexSetup.get(db);
  if (existing) return existing;

  const setup = Promise.all([
    db.collection("users").createIndex({ email: 1 }, { unique: true }),
    db.collection("sessions").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    db.collection("loginAttempts").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    db.collection("documents").createIndex({ ownerId: 1, updatedAt: -1 }),
    db.collection("documents").createIndex({ sharedWith: 1, updatedAt: -1 }),
  ]).catch((error) => {
    indexSetup.delete(db);
    throw error;
  });
  indexSetup.set(db, setup);
  return setup;
}
