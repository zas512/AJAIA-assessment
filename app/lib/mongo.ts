import { MongoClient } from "mongodb";

const cache = globalThis as typeof globalThis & {
  ajaiaMongo?: { uri: string; client: MongoClient };
};

export function storageConfigured() {
  return Boolean(process.env.MONGODB_URI?.trim());
}

export function database() {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) throw new Error("MongoDB is not configured");

  if (cache.ajaiaMongo?.uri !== uri) {
    const client = new MongoClient(uri, { serverSelectionTimeoutMS: 4000 });
    void cache.ajaiaMongo?.client.close().catch(() => {});
    cache.ajaiaMongo = { uri, client };
  }

  return cache.ajaiaMongo.client.db(process.env.MONGODB_DB || "ajaia");
}
