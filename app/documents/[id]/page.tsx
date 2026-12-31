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
      accounts = await publicAccounts([document.ownerId, ...document.sharedWith]);
    }
  } catch {
    return (
      <main className="workspace route-message">
        <h1>Could not open this document</h1>
        <p>Reload the page to try again.</p>
        <Link className="button secondary" href="/">Back to documents</Link>
      </main>
    );
  }

  if (!document) notFound();
  const owner = document.ownerId === viewer._id;
  const editable = owner || (document.editors?.includes(viewer._id) ?? false);
  const ownerName = accounts.find((account) => account._id === document.ownerId)?.name ?? "Workspace member";
  return <DocumentEditor
    key={`${id}:${viewer._id}`}
    id={id}
    title={document.title}
    content={document.content}
    revision={document.revision}
    editable={editable}
    owner={owner}
    viewerId={viewer._id}
    ownerName={ownerName}
    sharedWith={accounts.filter((account) => account._id !== document.ownerId).map((account) => ({
      ...account,
      role: document.editors?.includes(account._id) ? "editor" : "viewer",
    }))}
  />;
}
