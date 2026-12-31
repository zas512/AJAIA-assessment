import { MongoClient } from "mongodb";
import { hashPassword, verifyPassword } from "../app/lib/passwords.mjs";

const seedAccounts = [
  { _id: "morgan", name: "Morgan Lee", email: "morgan@ajaia.example" },
  { _id: "riley", name: "Riley Chen", email: "riley@ajaia.example" },
];
const demoPassword = "qwerty123";
const uri = process.env.MONGODB_URI?.trim();

async function seed() {
  if (!uri) throw new Error("Set MONGODB_URI in .env.local first.");
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 });
  try {
    const db = client.db(process.env.MONGODB_DB || "ajaia");
    const users = db.collection("users");
    const sessions = db.collection("sessions");
    await Promise.all([
      users.createIndex({ email: 1 }, { unique: true }),
      sessions.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
      db.collection("loginAttempts").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
      db.collection("documents").createIndex({ ownerId: 1, updatedAt: -1 }),
      db.collection("documents").createIndex({ sharedWith: 1, updatedAt: -1 }),
    ]);

    for (const account of seedAccounts) {
      const identity = { _id: account._id, email: account.email };
      const existing = await users.findOne(identity);
      if (existing && await verifyPassword(demoPassword, existing.passwordHash)) {
        console.log(`Demo account ready: ${account.email}`);
        continue;
      }
      const passwordHash = await hashPassword(demoPassword);
      await users.updateOne(
        identity,
        { $set: { passwordHash }, $setOnInsert: { name: account.name } },
        { upsert: true },
      );
      if (existing) await sessions.deleteMany({ accountId: account._id });
      console.log(`Demo account ready: ${account.email}`);
    }
  } finally {
    await client.close();
  }
}

seed().catch((error) => {
  if (error.message === "Set MONGODB_URI in .env.local first.") {
    console.error(error.message);
  } else {
    console.error(`Could not seed the database (${error.name}). Check the connection and database permissions.`);
  }
  process.exitCode = 1;
});
