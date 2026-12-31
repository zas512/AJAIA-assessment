import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const deriveKey = promisify(scrypt);
const parameters = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const keyLength = 32;
const dummyHash = `${"00".repeat(16)}:${"00".repeat(keyLength)}`;

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await deriveKey(password, salt, keyLength, parameters);
  return `${salt.toString("hex")}:${key.toString("hex")}`;
}

export async function verifyPassword(password, storedHash = dummyHash) {
  if (!/^[\da-f]{32}:[\da-f]{64}$/.test(storedHash)) return false;
  const [salt, expected] = storedHash.split(":");
  const key = await deriveKey(password, Buffer.from(salt, "hex"), keyLength, parameters);
  return timingSafeEqual(key, Buffer.from(expected, "hex"));
}
