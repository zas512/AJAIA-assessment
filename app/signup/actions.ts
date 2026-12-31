"use server";

import { redirect } from "next/navigation";
import { normalizeEmail, registerAccount, startSession } from "../lib/accounts";

export async function createAccount(_previous: { error: string }, formData: FormData) {
  const rawName = formData.get("name");
  const name = typeof rawName === "string" ? rawName.trim() : "";
  const email = normalizeEmail(formData.get("email"));
  const password = formData.get("password");

  if (!name || name.length > 80) return { error: "Enter a name up to 80 characters." };
  if (!email) return { error: "Enter a valid email address." };
  if (typeof password !== "string" || password.length < 8 || password.length > 256) {
    return { error: "Use a password between 8 and 256 characters." };
  }

  let accountId: string | null;
  try {
    accountId = await registerAccount(name, email, password);
  } catch {
    return { error: "Could not create the account. Try again in a moment." };
  }
  if (!accountId) return { error: "An account already uses that email. Sign in to manage it." };

  try {
    await startSession(accountId);
  } catch {
    redirect("/login?created=1");
  }
  redirect("/");
}
