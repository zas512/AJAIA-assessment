import { randomBytes } from "node:crypto";
import { appendFile } from "node:fs/promises";
import { MongoClient } from "mongodb";
import { hashPassword } from "../app/lib/passwords.mjs";

const seedAccounts = [
  { _id: "morgan", name: "Morgan Lee", email: "morgan@ajaia.example" },
  { _id: "riley", name: "Riley Chen", email: "riley@ajaia.example" },
];
const uri = process.env.MONGODB_URI?.trim();
const saveCredentials = process.argv.includes("--save-credentials");

async function seed() {
  if (!uri) throw new Error("Set MONGODB_URI in .env.local first.");
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 });
  try {
    const db = client.db(process.env.MONGODB_DB || "ajaia");
    const users = db.collection("users");
    await Promise.all([
      users.createIndex({ email: 1 }, { unique: true }),
      db.collection("sessions").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
      db.collection("loginAttempts").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
      db.collection("documents").createIndex({ ownerId: 1, updatedAt: -1 }),
      db.collection("documents").createIndex({ sharedWith: 1, updatedAt: -1 }),
    ]);

    for (const account of seedAccounts) {
      const existing = await users.findOne({ _id: account._id });
      if (existing) {
        console.log(`Account already exists: ${existing.email}`);
        continue;
      }
      const envKey = `SEED_${account._id.toUpperCase()}_PASSWORD`;
      const supplied = process.env[envKey];
      if (supplied !== undefined && (supplied.length < 12 || supplied.length > 256)) {
        throw new Error(`${envKey} must be between 12 and 256 characters.`);
      }
      const password = supplied ?? randomBytes(24).toString("base64url");
      const passwordHash = await hashPassword(password);
      const result = await users.updateOne(
        { _id: account._id },
        { $setOnInsert: { ...account, passwordHash } },
        { upsert: true },
      );
      if (!result.upsertedCount) {
        console.log(`Account already exists: ${account.email}`);
        continue;
      }
      console.log(`Created account: ${account.email}`);
      if (supplied === undefined && saveCredentials) {
        await appendFile(".env.seed.local", `${envKey}=${password}\n`, { mode: 0o600 });
      } else if (supplied === undefined) {
        console.log(`Generated password for ${account.email}: ${password}`);
      }
    }
  } finally {
    await client.close();
  }
}

seed().catch((error) => {
  if (error.message === "Set MONGODB_URI in .env.local first." || /^SEED_\w+ must be between/.test(error.message)) {
    console.error(error.message);
  } else {
    console.error(`Could not seed the database (${error.name}). Check the connection, permissions, and local credential file.`);
  }
  process.exitCode = 1;
});
