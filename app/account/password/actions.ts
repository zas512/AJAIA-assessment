"use server";

import { redirect } from "next/navigation";
import { activeAccount, replacePassword, startSession } from "../../lib/accounts";

export async function changePassword(_previous: { error?: string; saved?: boolean }, formData: FormData) {
  const account = await activeAccount();
  if (!account || formData.get("account") !== account._id) {
    return { error: "Your session changed. Sign in and reopen this page." };
  }

  const password = formData.get("password");
  if (typeof password !== "string" || password.length < 8 || password.length > 256) {
    return { error: "Use a password between 8 and 256 characters." };
  }

  let version: number | null;
  try {
    version = await replacePassword(account, password);
  } catch {
    return { error: "Could not update your password. Try again." };
  }
  if (version === null) return { error: "Your account changed. Sign in again to continue." };

  try {
    await startSession(account._id, version);
  } catch {
    redirect("/login?passwordUpdated=1");
  }
  return { saved: true };
}
