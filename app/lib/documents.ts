import { ObjectId, type UpdateFilter } from "mongodb";
import type { JSONContent } from "@tiptap/core";
import type { ShareRole } from "./document-access.ts";
import { database } from "./mongo.ts";

type DocumentRecord = {
  title: string;
  content: JSONContent;
  ownerId: string;
  sharedWith: string[];
  editors?: string[];
  updatedAt: Date;
  revision: number;
};

function collection() {
  return database().collection<DocumentRecord>("documents");
}

function documentId(id: string) {
  return typeof id === "string" && /^[a-f0-9]{24}$/i.test(id) ? new ObjectId(id) : null;
}

export async function listDocuments(accountId: string, view: "owned" | "shared") {
  const filter = view === "owned"
    ? { ownerId: accountId }
    : { sharedWith: accountId, ownerId: { $ne: accountId } };

  return collection()
    .find(filter)
    .project<Pick<DocumentRecord, "title" | "updatedAt" | "ownerId"> & { _id: ObjectId }>(
      { title: 1, updatedAt: 1, ownerId: 1 },
    )
    .sort({ updatedAt: -1 })
    .toArray();
}

export async function readDocument(id: string, accountId: string) {
  const _id = documentId(id);
  if (!_id) return null;
  return collection().findOne({
    _id,
    $or: [{ ownerId: accountId }, { sharedWith: accountId }],
  });
}

export async function createDocument(ownerId: string, title: string, content: JSONContent) {
  const result = await collection().insertOne({
    ownerId, title, content, sharedWith: [], updatedAt: new Date(), revision: 1,
  });
  return result.insertedId.toHexString();
}

export async function updateDocument(id: string, accountId: string, revision: number, content: JSONContent) {
  const _id = documentId(id);
  if (!_id) return false;
  const result = await collection().updateOne(
    { _id, revision, $or: [{ ownerId: accountId }, { editors: accountId, sharedWith: accountId }] },
    { $set: { content, updatedAt: new Date() }, $inc: { revision: 1 } },
  );
  return result.matchedCount === 1;
}

export async function renameDocument(id: string, ownerId: string, previousTitle: string, title: string) {
  const _id = documentId(id);
  if (!_id) return false;
  const result = await collection().updateOne(
    { _id, ownerId, title: previousTitle },
    { $set: { title, updatedAt: new Date() } },
  );
  return result.matchedCount === 1;
}

export async function setDocumentAccess(
  id: string,
  ownerId: string,
  recipient: string,
  role: ShareRole | null,
  existingOnly = false,
) {
  const _id = documentId(id);
  if (!_id || ownerId === recipient) return false;

  let update: UpdateFilter<DocumentRecord>;
  switch (role) {
    case "editor":
      update = { $addToSet: { sharedWith: recipient, editors: recipient } };
      break;
    case "viewer":
      update = { $addToSet: { sharedWith: recipient }, $pull: { editors: recipient } };
      break;
    case null:
      update = { $pull: { sharedWith: recipient, editors: recipient } };
      break;
  }
  const result = await collection().updateOne(
    { _id, ownerId, ...(existingOnly || role === null ? { sharedWith: recipient } : {}) },
    update,
  );
  return result.matchedCount === 1;
}
