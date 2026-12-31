import { ArrowUpRight, ChevronDown, FileText, Files, Plus, Users } from "lucide-react";
import Link from "next/link";
import { switchAccount } from "./actions";
import { ImportButton } from "./ui/import-button";
import { activeAccount, demoAccounts, findAccount } from "./lib/accounts";
import { listDocuments, storageConfigured } from "./lib/documents";

const formatDate = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" });

export default async function HomePage({ searchParams }: {
  searchParams: Promise<{ view?: string }>;
}) {
  const [account, query] = await Promise.all([activeAccount(), searchParams]);
  const view = query.view === "shared" ? "shared" : "owned";
  const configured = storageConfigured();
  let documents: Awaited<ReturnType<typeof listDocuments>> = [];
  let unavailable = false;
  if (configured) {
    try {
      documents = await listDocuments(account.id, view);
    } catch {
      unavailable = true;
    }
  }

  return (
    <>
      <header className="site-header">
        <div className="header-inner">
          <Link href="/" className="brand"><span className="brand-mark"><Files size={18} /></span> AJAIA<span className="brand-divider" /><span className="brand-section">Workspace</span></Link>
          <details className="account-menu">
            <summary aria-label={`Switch demo account. Active account: ${account.name}`}>
              <span className={`avatar ${account.id}`}>{account.initials}</span>
              <span className="account-name">{account.name}</span>
              <ChevronDown size={15} />
            </summary>
            <form className="account-options" action={switchAccount}>
              <p>Demo accounts</p>
              {demoAccounts.map((option) => (
                <button key={option.id} name="account" value={option.id} disabled={account.id === option.id}>
                  <span className={`avatar ${option.id}`}>{option.initials}</span>
                  {option.name}
                  {account.id === option.id && <span className="active-account">Active</span>}
                </button>
              ))}
            </form>
          </details>
        </div>
      </header>

      <main className="workspace">
        <section className="workspace-hero" aria-labelledby="workspace-heading">
          <div>
            <h1 id="workspace-heading">Documents</h1>
            <p>Create a draft, import your notes, or open a document shared with you.</p>
          </div>
          <div className="hero-actions">
            <ImportButton />
            <Link className="button primary" href="/documents/new"><Plus size={17} /> New document</Link>
          </div>
        </section>

        <nav className="document-tabs" aria-label="Document views">
          <Link href="/" aria-current={view === "owned" ? "page" : undefined}><Files size={17} /> My documents</Link>
          <Link href="/?view=shared" aria-current={view === "shared" ? "page" : undefined}><Users size={17} /> Shared with me</Link>
        </nav>

        {!configured && <p className="notice">MongoDB is not connected yet. You can open a draft and try the editor while storage is being set up.</p>}
        {unavailable ? (
          <p className="notice" role="alert">Could not load documents. Check the MongoDB connection and reload this page.</p>
        ) : documents.length ? (
          <section className="document-list" aria-label={view === "owned" ? "My documents" : "Shared with me"}>
            <div className="list-labels"><span>Title</span><span>Owner</span><span>Last edited</span><span /></div>
            <ul>
              {documents.map((document) => (
                <li key={document._id.toHexString()}>
                  <Link className="document-row" href={`/documents/${document._id.toHexString()}`}>
                    <span className="row-title"><span className="file-icon"><FileText size={18} /></span><strong>{document.title}</strong></span>
                    <span className="row-owner">{view === "owned" ? "You" : (findAccount(document.ownerId)?.name ?? "Workspace member")}</span>
                    <time dateTime={document.updatedAt.toISOString()}>{formatDate.format(document.updatedAt)}</time>
                    <ArrowUpRight className="row-arrow" size={16} aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : (
          <section className="empty-shelf">
            <div className="paper-icon" aria-hidden>{view === "owned" ? <FileText size={32} strokeWidth={1.5} /> : <Users size={32} strokeWidth={1.5} />}</div>
            <h2>{view === "owned" ? "Your first draft starts here" : "No shared documents yet"}</h2>
            <p>{view === "owned" ? "Start with a blank page or bring in an existing text file." : "Documents shared with this demo account will appear here."}</p>
            {view === "owned" && <Link className="text-link" href="/documents/new"><Plus size={16} /> Create a document</Link>}
          </section>
        )}
      </main>
    </>
  );
}
