import Link from "next/link";
import { notFound } from "next/navigation";
import { activeAccount, demoAccounts, findAccount } from "../../lib/accounts";
import { readDocument, storageConfigured } from "../../lib/documents";
import { DocumentEditor } from "../../ui/document-editor";

export default async function DocumentPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, viewer] = await Promise.all([params, activeAccount()]);
  let document: Awaited<ReturnType<typeof readDocument>> = null;
  try {
    if (storageConfigured()) document = await readDocument(id, viewer.id);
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
  const editable = document.ownerId === viewer.id;
  return <DocumentEditor
    key={`${id}:${viewer.id}`}
    id={id}
    title={document.title}
    content={document.content}
    revision={document.revision}
    editable={editable}
    configured
    viewerId={viewer.id}
    ownerName={findAccount(document.ownerId)?.name ?? "Workspace member"}
    sharedWith={editable ? document.sharedWith : []}
    recipients={editable ? demoAccounts.filter((account) => account.id !== viewer.id) : []}
  />;
}
