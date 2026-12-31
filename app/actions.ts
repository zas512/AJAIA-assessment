"use server";

import { getSchema, type JSONContent } from "@tiptap/core";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { accountByEmail, activeAccount, normalizeEmail } from "./lib/accounts";
import { createDocument, inviteEditor, readDocument, renameDocument, updateDocument } from "./lib/documents";
import { extensions } from "./lib/editor-schema";

const maxTitle = 120;
const maxTextBytes = 100_000;
const maxContentLength = 400_000;

function normalizeTitle(title: unknown) {
  if (typeof title !== "string") return null;
  const trimmed = title.trim();
  return trimmed && trimmed.length <= maxTitle ? trimmed : null;
}

export async function saveDocumentTitle(id: string, viewerId: string, previousTitle: string, title: string) {
  const cleanTitle = normalizeTitle(title);
  if (!cleanTitle) return { error: "Enter a title between 1 and 120 characters." };
  const account = await activeAccount();
  if (!account || account._id !== viewerId) return { error: "Your session changed. Sign in again before renaming." };

  try {
    if (typeof previousTitle !== "string" || !(await renameDocument(id, account._id, previousTitle, cleanTitle))) {
      return { error: "The title changed or you no longer have permission to rename this document." };
    }
  } catch {
    return { error: "Could not update the title. Try again." };
  }

  revalidatePath("/");
  revalidatePath(`/documents/${id}`);
  return { title: cleanTitle };
}

export async function saveDocument(
  id: string | null,
  viewerId: string,
  revision: number,
  title: string | null,
  serializedContent: string,
) {
  const account = await activeAccount();
  if (!account || account._id !== viewerId) return { error: "Your session changed. Sign in again before saving." };
  const cleanTitle = normalizeTitle(title);
  if (id === null && !cleanTitle) {
    return { error: "Enter a title between 1 and 120 characters." };
  }

  if (typeof serializedContent !== "string" || Buffer.byteLength(serializedContent) > maxContentLength) {
    return { error: "The document is too large or has an invalid format." };
  }
  let validated: JSONContent;
  try {
    const content: JSONContent = JSON.parse(serializedContent);
    if (content?.type !== "doc") return { error: "The document has an invalid format." };
    const node = getSchema(extensions).nodeFromJSON(content);
    node.check();
    validated = node.toJSON();
  } catch {
    return { error: "The document contains formatting that cannot be saved." };
  }

  let savedId = id;
  try {
    if (id === null) {
      savedId = await createDocument(account._id, cleanTitle!, validated);
    } else if (
      typeof id !== "string" ||
      !Number.isSafeInteger(revision) ||
      !(await updateDocument(id, account._id, revision, validated))
    ) {
      return { error: "The document changed or you no longer have edit access. Copy any unsaved text before reopening it." };
    }
  } catch {
    return { error: "Could not save to MongoDB. Try again." };
  }

  revalidatePath("/");
  if (id) revalidatePath(`/documents/${id}`);
  if (id === null) redirect(`/documents/${savedId}`);
  return { success: true as const };
}

export async function importText(_previous: { error: string }, formData: FormData) {
  const account = await activeAccount();
  if (!account) return { error: "Sign in again before importing a file." };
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
    const title = file.name.slice(0, -4).trim().slice(0, maxTitle) || "Imported document";
    id = await createDocument(account._id, title, content);
  } catch {
    return { error: "Could not import this file. Check the database connection and try again." };
  }
  revalidatePath("/");
  redirect(`/documents/${id}`);
}

export async function shareDocument(id: string, recipientEmail: string) {
  const owner = await activeAccount();
  if (!owner) return { error: "Sign in again before sending an invitation." };
  const email = normalizeEmail(recipientEmail);
  if (!email || email === owner.email) return { error: "Enter the email address of another workspace account." };
  try {
    const document = await readDocument(id, owner._id);
    if (document?.ownerId !== owner._id) {
      return { error: "Only the document owner can share it." };
    }
    const recipient = await accountByEmail(email);
    if (!recipient) return { error: "No workspace account uses that email." };
    if (!(await inviteEditor(id, owner._id, recipient._id))) {
      return { error: "Only the document owner can share it." };
    }
    revalidatePath(`/documents/${id}`);
    return { recipient };
  } catch {
    return { error: "Could not share this document. Try again." };
  }
}
