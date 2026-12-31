import Link from "next/link";
import { notFound } from "next/navigation";
import { publicAccounts, requireAccount } from "../../lib/accounts";
import { readDocument } from "../../lib/documents";
import { DocumentEditor } from "../../ui/document-editor";

export default async function DocumentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const viewer = await requireAccount(`/documents/${id}`);
  let document: Awaited<ReturnType<typeof readDocument>> = null;
  let accounts: Awaited<ReturnType<typeof publicAccounts>> = [];
  try {
    document = await readDocument(id, viewer._id);
    if (document) {
      accounts = await publicAccounts(document.ownerId === viewer._id ? document.sharedWith : [document.ownerId]);
    }
  } catch {
    return (
      <main className="workspace route-message">
        <h1>Could not open this document</h1>
        <p>Check the MongoDB connection and reload the page.</p>
        <Link className="button secondary" href="/">Back to documents</Link>
      </main>
    );
  }

  if (!document) notFound();
  const owner = document.ownerId === viewer._id;
  const editable = owner || (document.editors?.includes(viewer._id) ?? false);
  return <DocumentEditor
    key={`${id}:${viewer._id}`}
    id={id}
    title={document.title}
    content={document.content}
    revision={document.revision}
    editable={editable}
    owner={owner}
    viewerId={viewer._id}
    ownerName={owner ? viewer.name : (accounts[0]?.name ?? "Workspace member")}
    sharedWith={owner ? accounts.map((account) => ({
      ...account,
      editable: document.editors?.includes(account._id) ?? false,
    })) : []}
  />;
}
