import { ArrowUpRight, ChevronDown, FileText, Files, Plus, Users } from "lucide-react";
import Link from "next/link";
import { signOut } from "./login/actions";
import { ImportButton } from "./ui/import-button";
import { publicAccounts, requireAccount } from "./lib/accounts";
import { listDocuments } from "./lib/documents";

const formatDate = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" });

export default async function HomePage({ searchParams }: {
  searchParams: Promise<{ view?: string }>;
}) {
  const [account, query] = await Promise.all([requireAccount(), searchParams]);
  const view = query.view === "shared" ? "shared" : "owned";
  const initials = account.name.split(/\s+/).slice(0, 2).map((name) => name[0]).join("");
  let documents: Awaited<ReturnType<typeof listDocuments>> = [];
  let ownerNames = new Map<string, string>();
  let unavailable = false;
  try {
    documents = await listDocuments(account._id, view);
    if (view === "shared") {
      const owners = await publicAccounts([...new Set(documents.map((document) => document.ownerId))]);
      ownerNames = new Map(owners.map((owner) => [owner._id, owner.name]));
    }
  } catch {
    unavailable = true;
  }

  return (
    <>
      <header className="site-header">
        <div className="header-inner">
          <Link href="/" className="brand"><span className="brand-mark"><Files size={18} /></span> AJAIA<span className="brand-divider" /><span className="brand-section">Workspace</span></Link>
          <details className="account-menu">
            <summary aria-label={`Account menu for ${account.name}`}>
              <span className="avatar">{initials}</span>
              <span className="account-name">{account.name}</span>
              <ChevronDown size={15} />
            </summary>
            <div className="menu-panel account-options">
              <p>{account.email}</p>
              <Link href="/account/password">Change password</Link>
              <form action={signOut}>
                <button type="submit">Sign out</button>
              </form>
            </div>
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

        {unavailable ? (
          <p className="notice" role="alert">Could not load documents. Reload the page to try again.</p>
        ) : documents.length ? (
          <section className="document-list" aria-label={view === "owned" ? "My documents" : "Shared with me"}>
            <div className="list-labels"><span>Title</span><span>Owner</span><span>Last edited</span><span /></div>
            <ul>
              {documents.map((document) => (
                <li key={document._id.toHexString()}>
                  <Link className="document-row" href={`/documents/${document._id.toHexString()}`}>
                    <span className="row-title"><span className="file-icon"><FileText size={18} /></span><strong>{document.title}</strong></span>
                    <span className="row-owner">{view === "owned" ? "You" : (ownerNames.get(document.ownerId) ?? "Workspace member")}</span>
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
            <p>{view === "owned" ? "Start with a blank page or bring in an existing text file." : "Documents you’re invited to will appear here."}</p>
            {view === "owned" && <Link className="text-link" href="/documents/new"><Plus size={16} /> Create a document</Link>}
          </section>
        )}
      </main>
    </>
  );
}
