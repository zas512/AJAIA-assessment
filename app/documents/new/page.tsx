import { requireAccount } from "../../lib/accounts";
import { DocumentEditor } from "../../ui/document-editor";

export default async function NewDocumentPage() {
  const viewer = await requireAccount("/documents/new");
  return <DocumentEditor
    id={null}
    title="Untitled document"
    content={{ type: "doc", content: [{ type: "paragraph" }] }}
    revision={0}
    viewerId={viewer._id}
    editable
    owner
    ownerName={viewer.name}
    sharedWith={[]}
  />;
}
