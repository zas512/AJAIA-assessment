"use server";

import { getSchema, type JSONContent } from "@tiptap/core";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { activeAccount, findAccount } from "./lib/accounts";
import { createDocument, grantViewAccess, storageConfigured, updateDocument } from "./lib/documents";
import { extensions } from "./lib/editor-schema";

const maxTitle = 120;
const maxTextBytes = 100_000;
const maxContentLength = 400_000;

export async function switchAccount(formData: FormData) {
  const account = findAccount(formData.get("account"));
  if (account) {
    const jar = await cookies();
    jar.set("ajaia-account", account.id, {
      httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/",
    });
  }
  redirect("/");
}

export async function saveDocument(
  id: string | null,
  viewerId: string,
  revision: number,
  title: string,
  content: JSONContent,
) {
  if (!storageConfigured()) return { error: "Connect MongoDB before saving this draft." };
  const { id: accountId } = await activeAccount();
  if (accountId !== viewerId) return { error: "Your demo account changed. Reopen the document to continue." };
  if (typeof title !== "string" || !title.trim() || title.trim().length > maxTitle) {
    return { error: "Enter a title between 1 and 120 characters." };
  }

  let validated: JSONContent;
  try {
    if (!content || content.type !== "doc" || Buffer.byteLength(JSON.stringify(content)) > maxContentLength) {
      return { error: "The document is too large or has an invalid format." };
    }
    const node = getSchema(extensions).nodeFromJSON(content);
    node.check();
    validated = node.toJSON();
  } catch {
    return { error: "The document contains formatting that cannot be saved." };
  }

  let savedId = id;
  try {
    if (id === null) {
      savedId = await createDocument(accountId, title.trim(), validated);
    } else if (
      typeof id !== "string" ||
      !Number.isSafeInteger(revision) ||
      !(await updateDocument(id, accountId, revision, title.trim(), validated))
    ) {
      return { error: "The document changed or you no longer have edit access. Copy any unsaved text before reopening it." };
    }
  } catch {
    return { error: "Could not save to MongoDB. Try again." };
  }

  revalidatePath("/");
  if (id === null) redirect(`/documents/${savedId}`);
  return { success: true as const };
}

export async function importText(_previous: { error: string }, formData: FormData) {
  if (!storageConfigured()) return { error: "Connect MongoDB before importing a file." };
  const file = formData.get("file");
  if (!(file instanceof File) || !file.name.toLowerCase().endsWith(".txt")) {
    return { error: "Choose a .txt file." };
  }
  if (file.size > maxTextBytes) return { error: "Choose a .txt file smaller than 100 KB." };

  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
  } catch {
    return { error: "Choose a UTF-8 plain text file." };
  }
  if (text.includes("\u0000")) return { error: "Choose a UTF-8 plain text file." };

  let id: string;
  try {
    const content: JSONContent = {
      type: "doc",
      content: text.split(/\r\n|\r|\n/).map((line) =>
        line ? { type: "paragraph", content: [{ type: "text", text: line }] } : { type: "paragraph" },
      ),
    };
    if (Buffer.byteLength(JSON.stringify(content)) > maxContentLength) {
      return { error: "This file has too many lines to import." };
    }
    const account = await activeAccount();
    const title = file.name.slice(0, -4).trim().slice(0, maxTitle) || "Imported document";
    id = await createDocument(account.id, title, content);
  } catch {
    return { error: "Could not import this file. Check the database connection and try again." };
  }
  revalidatePath("/");
  redirect(`/documents/${id}`);
}

export async function shareDocument(id: string, recipientId: string) {
  const owner = await activeAccount();
  const recipient = findAccount(recipientId);
  if (!recipient || recipient.id === owner.id) return { error: "Choose a different demo account." };
  try {
    if (!(await grantViewAccess(id, owner.id, recipient.id))) {
      return { error: "Only the document owner can share it." };
    }
    return { success: true as const };
  } catch {
    return { error: "Could not share this document. Try again." };
  }
}
