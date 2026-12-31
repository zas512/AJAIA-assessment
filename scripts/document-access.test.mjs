import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { ObjectId } from "mongodb";
import { database } from "../app/lib/mongo.ts";
import { createDocument, listDocuments, readDocument, renameDocument, setDocumentAccess, updateDocument } from "../app/lib/documents.ts";

test("owners can grant, change, and revoke access while other documents stay private", async () => {
  const owner = randomUUID();
  const editor = randomUUID();
  const outsider = randomUUID();
  const ids = [];
  const doc = (text) => ({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text }] }] });
  const db = database();
  try {
    const privateId = await createDocument(owner, "Owner's draft", doc("Initial text"));
    ids.push(new ObjectId(privateId));
    const editorId = await createDocument(editor, "Editor's draft", doc("Personal text"));
    ids.push(new ObjectId(editorId));

    assert.equal(await readDocument(privateId, editor), null);
    assert.equal(await updateDocument(privateId, editor, 1, doc("Denied")), false);
    assert.equal(await setDocumentAccess(privateId, editor, outsider, "editor"), false);
    assert.equal(await setDocumentAccess(privateId, owner, editor, "viewer"), true);
    assert.ok(await readDocument(privateId, editor));
    assert.equal(await updateDocument(privateId, editor, 1, doc("Viewer write denied")), false);
    assert.equal(await setDocumentAccess(privateId, owner, editor, "editor", true), true);
    assert.equal(await setDocumentAccess(privateId, owner, editor, "editor", true), true);
    assert.equal(await readDocument(privateId, outsider), null);
    assert.equal(await readDocument(editorId, owner), null);

    assert.deepEqual((await listDocuments(editor, "owned")).map((row) => row.title), ["Editor's draft"]);
    assert.deepEqual((await listDocuments(editor, "shared")).map((row) => row.title), ["Owner's draft"]);
    assert.equal(await renameDocument(privateId, editor, "Owner's draft", "Denied rename"), false);
    assert.equal(await renameDocument(privateId, owner, "Owner's draft", "New title"), true);
    assert.equal(await renameDocument(privateId, owner, "Owner's draft", "Stale rename"), false);
    assert.equal(await updateDocument(privateId, editor, 1, doc("Collaborator edit")), true);
    assert.equal(await updateDocument(privateId, owner, 1, doc("Denied")), false);
    const saved = await readDocument(privateId, owner);
    assert.equal(saved.title, "New title");
    assert.deepEqual(saved.content, doc("Collaborator edit"));
    assert.deepEqual(saved.sharedWith, [editor]);

    assert.equal(await setDocumentAccess(privateId, outsider, editor, "viewer", true), false);
    assert.equal(await setDocumentAccess(privateId, owner, editor, "viewer", true), true);
    assert.ok(await readDocument(privateId, editor));
    assert.equal(await updateDocument(privateId, editor, saved.revision, doc("Downgraded write denied")), false);

    assert.equal(await setDocumentAccess(privateId, owner, editor, null, true), true);
    assert.equal(await readDocument(privateId, editor), null);
    assert.deepEqual(await listDocuments(editor, "shared"), []);
    assert.equal(await setDocumentAccess(privateId, owner, editor, "editor", true), false);
    assert.deepEqual((await readDocument(privateId, owner)).content, doc("Collaborator edit"));
  } finally {
    try {
      if (ids.length) await db.collection("documents").deleteMany({ _id: { $in: ids } });
    } finally {
      await db.client.close();
    }
  }
});
