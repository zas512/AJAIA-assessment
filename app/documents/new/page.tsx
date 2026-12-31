import { activeAccount } from "../../lib/accounts";
import { storageConfigured } from "../../lib/documents";
import { DocumentEditor } from "../../ui/document-editor";

export default async function NewDocumentPage() {
  const viewer = await activeAccount();
  return <DocumentEditor
    id={null}
    title="Untitled document"
    content={{ type: "doc", content: [{ type: "paragraph" }] }}
    revision={0}
    viewerId={viewer.id}
    editable
    configured={storageConfigured()}
    ownerName={viewer.name}
    sharedWith={[]}
    recipients={[]}
  />;
}
