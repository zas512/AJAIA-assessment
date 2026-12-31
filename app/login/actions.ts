"use server";

import { redirect } from "next/navigation";
import { authenticate, endSession, loginDestination, normalizeEmail } from "../lib/accounts";

const invalidCredentials = "Email or password is incorrect, or there have been too many attempts.";

export async function signIn(_previous: { error: string }, formData: FormData) {
  const email = normalizeEmail(formData.get("email"));
  const password = formData.get("password");
  if (!email || typeof password !== "string" || !password || password.length > 256) {
    return { error: invalidCredentials };
  }

  try {
    if (!(await authenticate(email, password))) return { error: invalidCredentials };
  } catch {
    return { error: "Sign-in is temporarily unavailable. Try again in a moment." };
  }

  redirect(loginDestination(formData.get("next")));
}

export async function signOut() {
  try {
    await endSession();
  } catch {
    // The browser cookie is cleared even if the database is temporarily offline.
  }
  redirect("/login");
}
