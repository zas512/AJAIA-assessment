import { createHash, randomBytes, randomUUID } from "node:crypto";
import { MongoServerError } from "mongodb";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { database, ensureDatabaseIndexes } from "./mongo";
import { hashPassword, verifyPassword } from "./passwords.mjs";

type Account = {
  _id: string;
  name: string;
  email: string;
  passwordHash: string;
  passwordVersion?: number;
};

type SignedInAccount = Pick<Account, "_id" | "name" | "email" | "passwordVersion">;
type AccountName = Pick<Account, "_id" | "name">;
type Session = { _id: string; accountId: string; expiresAt: Date; passwordVersion?: number };
type Attempt = { _id: string; count: number; expiresAt: Date };
const cookieName = "ajaia-session";
const sessionSeconds = 60 * 60 * 24 * 7;
const attemptWindowMs = 15 * 60 * 1000;
const accountFields = { name: 1, email: 1, passwordVersion: 1 };
const cookieOptions = {
  httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/",
};

export function normalizeEmail(value: unknown) {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}

function users() {
  return database().collection<Account>("users");
}

function sessions() {
  return database().collection<Session>("sessions");
}

function hash(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

function validToken(value: string | undefined): value is string {
  return !!value && /^[a-f0-9]{64}$/.test(value);
}

export async function publicAccounts(ids: string[]) {
  if (!ids.length) return [];
  return users().find({ _id: { $in: ids } }).project<AccountName>({ name: 1 }).toArray();
}

export async function accountByEmail(email: string) {
  return users().findOne<AccountName>({ email }, { projection: { name: 1 } });
}

export const activeAccount = cache(async () => {
  const token = (await cookies()).get(cookieName)?.value;
  if (!validToken(token)) return null;
  const session = await sessions().findOne({ _id: hash(token), expiresAt: { $gt: new Date() } });
  if (!session) return null;
  const account = await users().findOne<SignedInAccount>({ _id: session.accountId }, { projection: accountFields });
  if (!account || (account.passwordVersion ?? 0) !== (session.passwordVersion ?? 0)) return null;
  return account;
});

export function loginDestination(value: unknown) {
  if (value === "/account/password") return value;
  return typeof value === "string" && /^\/documents\/(new|[a-f0-9]{24})$/i.test(value) ? value : "/";
}

export async function requireAccount(destination = "/") {
  const account = await activeAccount();
  if (!account) redirect(destination === "/" ? "/login" : `/login?next=${encodeURIComponent(destination)}`);
  return account;
}

export async function authenticate(email: string, password: string) {
  await ensureDatabaseIndexes();
  const windowStart = Math.floor(Date.now() / attemptWindowMs) * attemptWindowMs;
  const attempts = database().collection<Attempt>("loginAttempts");
  const attempt = await attempts.findOneAndUpdate(
    { _id: hash(`${email}:${windowStart}`) },
    { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(windowStart + attemptWindowMs) } },
    { upsert: true, returnDocument: "after" },
  );
  if (!attempt || attempt.count > 10) return false;

  const account = await users().findOne({ email });
  const matches = await verifyPassword(password, account?.passwordHash);
  if (!account || !matches) return false;

  await startSession(account._id, account.passwordVersion);
  await attempts.deleteOne({ _id: attempt._id });
  return true;
}

export async function registerAccount(name: string, email: string, password: string) {
  await ensureDatabaseIndexes();
  if (await accountByEmail(email)) return null;
  const accountId = randomUUID();
  const passwordHash = await hashPassword(password);
  try {
    await users().insertOne({ _id: accountId, email, name, passwordHash });
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000) return null;
    throw error;
  }
  return accountId;
}

export async function replacePassword(account: SignedInAccount, password: string) {
  const passwordHash = await hashPassword(password);
  const result = await users().updateOne(
    { _id: account._id, passwordVersion: account.passwordVersion ?? { $exists: false } },
    { $set: { passwordHash }, $inc: { passwordVersion: 1 } },
  );
  return result.matchedCount === 1 ? (account.passwordVersion ?? 0) + 1 : null;
}

export async function startSession(accountId: string, passwordVersion = 0) {
  const jar = await cookies();
  const oldToken = jar.get(cookieName)?.value;
  if (validToken(oldToken)) await sessions().deleteOne({ _id: hash(oldToken) });
  const token = randomBytes(32).toString("hex");
  await sessions().insertOne({
    _id: hash(token),
    accountId,
    passwordVersion,
    expiresAt: new Date(Date.now() + sessionSeconds * 1000),
  });
  jar.set(cookieName, token, { ...cookieOptions, maxAge: sessionSeconds });
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(cookieName)?.value;
  try {
    if (validToken(token)) await sessions().deleteOne({ _id: hash(token) });
  } finally {
    jar.set(cookieName, "", { ...cookieOptions, maxAge: 0 });
  }
}
