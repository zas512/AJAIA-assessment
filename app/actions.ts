"use server";

import { getSchema, type JSONContent } from "@tiptap/core";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { accountByEmail, activeAccount, normalizeEmail } from "./lib/accounts";
import { createDocument, readDocument, renameDocument, setDocumentAccess, updateDocument } from "./lib/documents";
import { isShareRole, type ShareRole } from "./lib/document-access";
import { extensions } from "./lib/editor-schema";
import { checkImportFile } from "./lib/file-formats";
import { readImport } from "./lib/text-formats";

const maxTitle = 120;
const maxContentLength = 400_000;
const documentSchema = getSchema(extensions);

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
  if (typeof serializedContent !== "string" || Buffer.byteLength(serializedContent) > maxContentLength) {
    return { error: "The document is too large or has an invalid format." };
  }
  let validated: JSONContent;
  try {
    const content: JSONContent = JSON.parse(serializedContent);
    if (content?.type !== "doc") return { error: "The document has an invalid format." };
    const node = documentSchema.nodeFromJSON(content);
    node.check();
    validated = node.toJSON();
  } catch {
    return { error: "The document contains formatting that cannot be saved." };
  }

  let createdId: string | undefined;
  try {
    if (id === null) {
      const cleanTitle = normalizeTitle(title);
      if (!cleanTitle) return { error: "Enter a title between 1 and 120 characters." };
      createdId = await createDocument(account._id, cleanTitle, validated);
    } else if (
      !Number.isSafeInteger(revision) ||
      !(await updateDocument(id, account._id, revision, validated))
    ) {
      return { error: "The document changed or you no longer have edit access. Copy any unsaved text before reopening it." };
    }
  } catch {
    return { error: "Could not save to MongoDB. Try again." };
  }

  revalidatePath("/");
  if (createdId) redirect(`/documents/${createdId}`);
  revalidatePath(`/documents/${id}`);
  return { success: true as const };
}

export async function importDocument(_previous: { error: string }, formData: FormData) {
  const account = await activeAccount();
  if (!account) return { error: "Sign in again before importing a file." };
  const file = formData.get("file");
  if (!(file instanceof File)) return { error: "Choose a file to import." };
  const { format, error } = checkImportFile(file);
  if (error) return { error };

  let content: JSONContent;
  try {
    content = await readImport(new Uint8Array(await file.arrayBuffer()), format);
  } catch {
    return {
      error: format === "docx"
        ? "Could not read this Word file. Try a smaller .docx file."
        : `Could not read this file. Choose a UTF-8 .${format} file.`,
    };
  }
  if (Buffer.byteLength(JSON.stringify(content)) > maxContentLength) {
    return { error: "This file has too much content to import." };
  }

  const title = file.name.slice(0, file.name.lastIndexOf(".")).trim().slice(0, maxTitle) || "Imported document";
  let id: string;
  try {
    id = await createDocument(account._id, title, content);
  } catch {
    return { error: "Could not import this file. Try again." };
  }
  revalidatePath("/");
  redirect(`/documents/${id}`);
}

export async function shareDocument(id: string, recipientEmail: string, role: ShareRole) {
  const owner = await activeAccount();
  if (!owner) return { error: "Sign in again before sending an invitation." };
  if (!isShareRole(role)) return { error: "Choose view or edit access." };
  const email = normalizeEmail(recipientEmail);
  if (!email || email === owner.email) return { error: "Enter the email address of another workspace account." };
  try {
    const document = await readDocument(id, owner._id);
    if (document?.ownerId !== owner._id) {
      return { error: "Only the document owner can share it." };
    }
    const recipient = await accountByEmail(email);
    if (!recipient) return { error: "No workspace account uses that email." };
    if (!(await setDocumentAccess(id, owner._id, recipient._id, role))) {
      return { error: "Only the document owner can share it." };
    }
    revalidatePath(`/documents/${id}`);
    return { message: `${recipient.name} can now ${role === "editor" ? "edit" : "view"} this document.` };
  } catch {
    return { error: "Could not share this document. Try again." };
  }
}

export async function changeDocumentAccess(id: string, recipient: string, role: ShareRole | null) {
  const owner = await activeAccount();
  if (!owner) return { error: "Sign in again before changing access." };
  if (typeof recipient !== "string" || !recipient || (role !== null && !isShareRole(role))) {
    return { error: "Choose a workspace account and a valid access level." };
  }
  try {
    if (!(await setDocumentAccess(id, owner._id, recipient, role, true))) {
      return { error: "This account’s access has changed. Reopen the document to try again." };
    }
    revalidatePath(`/documents/${id}`);
    return { message: role === null ? "Access removed." : "Access updated." };
  } catch {
    return { error: "Could not update access. Try again." };
  }
}
