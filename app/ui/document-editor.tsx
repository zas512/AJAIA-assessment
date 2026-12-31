"use client";

import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import type { JSONContent } from "@tiptap/core";
import {
  ArrowLeft, Bold, Check, Download, Heading1, Heading2, Italic, List, ListOrdered,
  LockKeyhole, Pilcrow, Save, Underline, UserPlus, X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { changeDocumentAccess, saveDocument, saveDocumentTitle, shareDocument } from "../actions";
import { roleLabels, type Collaborator, type DocumentRole, type ShareRole } from "../lib/document-access";
import { extensions } from "../lib/editor-schema";
import { downloadFormats } from "../lib/file-formats";

type Props = {
  id: string | null;
  viewerId: string;
  title: string;
  content: JSONContent;
  revision: number;
  editable: boolean;
  owner: boolean;
  ownerName: string;
  sharedWith: Collaborator[];
};

export function DocumentEditor(props: Props) {
  const [title, setTitle] = useState(props.title);
  const [savedTitle, setSavedTitle] = useState(props.title);
  const [revision, setRevision] = useState(props.revision);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState("");
  const [titleError, setTitleError] = useState("");
  const [saving, startSaving] = useTransition();
  const [renaming, startRenaming] = useTransition();
  const changeCount = useRef(0);
  const titleChanged = title !== savedTitle;
  const hasDraftChanges = dirty || titleChanged || (!props.id && savedTitle !== props.title);

  function changed() {
    changeCount.current += 1;
    setDirty(true);
    setError("");
  }

  const editor = useEditor({
    extensions,
    content: props.content,
    editable: props.editable,
    immediatelyRender: false,
    editorProps: { attributes: { "aria-label": "Document body", "aria-multiline": "true", role: "textbox", "aria-readonly": String(!props.editable) } },
    onUpdate: changed,
  });

  const active = useEditorState({
    editor,
    selector: ({ editor }) => ({
      paragraph: editor?.isActive("paragraph"),
      heading1: editor?.isActive("heading", { level: 1 }),
      heading2: editor?.isActive("heading", { level: 2 }),
      bold: editor?.isActive("bold"),
      italic: editor?.isActive("italic"),
      underline: editor?.isActive("underline"),
      bulletList: editor?.isActive("bulletList"),
      orderedList: editor?.isActive("orderedList"),
    }),
  });

  useEffect(() => {
    if (!hasDraftChanges) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [hasDraftChanges]);

  function cancelTitle() {
    setTitle(savedTitle);
    setTitleError("");
  }

  function confirmTitle() {
    if (renaming || !titleChanged) return;
    const nextTitle = title.trim();
    if (!nextTitle) {
      setTitleError("Enter a document title.");
      return;
    }
    setTitleError("");
    const id = props.id;
    if (!id || nextTitle === savedTitle) {
      setTitle(nextTitle);
      setSavedTitle(nextTitle);
      return;
    }

    startRenaming(async () => {
      try {
        const result = await saveDocumentTitle(id, props.viewerId, savedTitle, nextTitle);
        if (result.error) {
          setTitleError(result.error);
        } else {
          setTitle(result.title);
          setSavedTitle(result.title);
        }
      } catch {
        setTitleError("Could not update the title. Try again.");
      }
    });
  }

  function save() {
    if (!editor || saving) return;
    const editsAtSave = changeCount.current;
    // ProseMirror attributes can have a null prototype. Send plain JSON across the server action.
    const body = JSON.stringify(editor.getJSON());
    if (!props.id) editor.setEditable(false, false);
    setError("");
    startSaving(async () => {
      try {
        const result = await saveDocument(props.id, props.viewerId, revision, props.id ? null : title, body);
        if (result?.error) {
          setError(result.error);
          if (!props.id) editor.setEditable(true, false);
        } else if (result?.success) {
          setRevision(revision + 1);
          if (changeCount.current === editsAtSave) setDirty(false);
        }
      } catch {
        setError("Could not save the document. Try again.");
        if (!props.id) editor.setEditable(true, false);
      }
    });
  }

  return (
    <main className="editor-view">
      <header className="editor-header">
        <div className="editor-top">
          <Link
            className="icon-button back-button"
            href={props.owner ? "/" : "/?view=shared"}
            aria-label="Back to documents"
            title="Back to documents"
            onNavigate={(event) => {
              if (hasDraftChanges && !window.confirm("Leave without saving your changes?")) event.preventDefault();
            }}
          ><ArrowLeft size={21} /></Link>
          <div className="editor-name">
            {props.owner ? (
              <div className="title-edit">
                <input aria-label="Document title" maxLength={120} value={title} readOnly={renaming || (saving && !props.id)}
                  onChange={(event) => {
                    setTitle(event.target.value);
                    setTitleError("");
                  }}
                  onKeyDown={(event) => {
                    if (event.nativeEvent.isComposing) return;
                    if (event.key === "Enter") confirmTitle();
                    if (event.key === "Escape" && !renaming) cancelTitle();
                  }}
                />
                {titleChanged && (
                  <>
                    <button className="icon-button" type="button" onClick={confirmTitle} disabled={renaming || (saving && !props.id)} aria-label="Save title" title="Save title"><Check size={16} /></button>
                    <button className="icon-button" type="button" onClick={cancelTitle} disabled={renaming || (saving && !props.id)} aria-label="Cancel title edit" title="Cancel title edit"><X size={16} /></button>
                  </>
                )}
              </div>
            ) : <h1>{title}</h1>}
            <span className="save-status" role="status">
              {props.editable
                ? (saving || renaming ? "Saving…" : hasDraftChanges || !props.id ? "Unsaved changes" : <><Check size={13} /> Saved</>)
                : <><LockKeyhole size={13} /> Read only</>}
              {!props.owner && <span className="shared-owner">Shared by {props.ownerName}</span>}
            </span>
          </div>
          <div className="editor-actions">
            {props.id && <PeopleWithAccess ownerName={props.ownerName} collaborators={props.sharedWith} />}
            {props.id && (
              <details className="download-menu">
                <summary className="button secondary"><Download size={16} /> Download</summary>
                <div className="menu-panel download-options">
                  {hasDraftChanges && <p>Downloads use the last saved version.</p>}
                  {Object.entries(downloadFormats).map(([format, { label }]) => (
                    <a key={format} href={`/documents/${props.id}/download/${format}`} download>{label}</a>
                  ))}
                </div>
              </details>
            )}
            {props.id && props.owner && <ShareButton id={props.id} collaborators={props.sharedWith} />}
            {props.editable && (
              <button className="button primary" type="button" disabled={!editor || saving || (!!props.id && !dirty)} onClick={save}>
                <Save size={16} /> <span>{saving ? "Saving…" : "Save"}</span>
              </button>
            )}
          </div>
        </div>
        {props.editable && editor && (
          <fieldset className="editor-tools" aria-label="Text formatting" disabled={saving && !props.id}>
            <div className="tool-group">
              <Tool label="Paragraph" icon={Pilcrow} pressed={active?.paragraph} run={() => editor.chain().focus().setParagraph().run()} />
              <Tool label="Heading 1" icon={Heading1} pressed={active?.heading1} run={() => editor.chain().focus().toggleHeading({ level: 1 }).run()} />
              <Tool label="Heading 2" icon={Heading2} pressed={active?.heading2} run={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} />
            </div>
            <div className="tool-group">
              <Tool label="Bold" icon={Bold} pressed={active?.bold} run={() => editor.chain().focus().toggleBold().run()} />
              <Tool label="Italic" icon={Italic} pressed={active?.italic} run={() => editor.chain().focus().toggleItalic().run()} />
              <Tool label="Underline" icon={Underline} pressed={active?.underline} run={() => editor.chain().focus().toggleUnderline().run()} />
            </div>
            <div className="tool-group">
              <Tool label="Bulleted list" icon={List} pressed={active?.bulletList} run={() => editor.chain().focus().toggleBulletList().run()} />
              <Tool label="Numbered list" icon={ListOrdered} pressed={active?.orderedList} run={() => editor.chain().focus().toggleOrderedList().run()} />
            </div>
          </fieldset>
        )}
      </header>
      <div className="editor-canvas">
        {titleError && <p className="notice form-error" role="alert">{titleError}</p>}
        {error && <p className="notice form-error" role="alert">{error}</p>}
        <div className="editor-paper">
          <EditorContent editor={editor} />
        </div>
      </div>
    </main>
  );
}

function Tool({ label, icon: Icon, pressed, run }: {
  label: string;
  icon: typeof Bold;
  pressed: boolean | undefined;
  run: () => void;
}) {
  return <button type="button" className="icon-button" aria-label={label} title={label} aria-pressed={!!pressed} onMouseDown={(event) => event.preventDefault()} onClick={run}><Icon size={18} /></button>;
}

function PeopleWithAccess({ ownerName, collaborators }: {
  ownerName: string;
  collaborators: Collaborator[];
}) {
  const people: { _id: string; name: string; role: DocumentRole }[] = [
    { _id: "owner", name: ownerName, role: "owner" },
    ...collaborators,
  ];
  const visible = people.slice(0, 2);
  const overflow = people.length - visible.length;

  return (
    <details className="access-menu">
      <summary className="access-summary" aria-label="People with access">
        <span className="avatar-stack" aria-hidden>
          {visible.map((person) => (
            <span className="avatar" key={person._id} title={`${person.name} · ${roleLabels[person.role]}`}>
              {person.name.split(/\s+/).slice(0, 2).map((part) => Array.from(part)[0]).join("").toUpperCase()}
            </span>
          ))}
          {overflow > 0 && <span className="avatar access-count">+{overflow}</span>}
        </span>
      </summary>
      <div className="menu-panel access-options">
        <p>People with access</p>
        <ul>
          {people.map((person) => (
            <li key={person._id}><span>{person.name}</span><span>{roleLabels[person.role]}</span></li>
          ))}
        </ul>
      </div>
    </details>
  );
}

function ShareButton({ id, collaborators }: {
  id: string;
  collaborators: Collaborator[];
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [email, setEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<ShareRole>("editor");
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [busy, startSharing] = useTransition();

  function updateAccess(action: () => Promise<{ error?: string; message?: string }>, onSuccess?: () => void) {
    setError("");
    setStatus("");
    startSharing(async () => {
      try {
        const result = await action();
        if (result.error) {
          setError(result.error);
        } else {
          setStatus(result.message);
          onSuccess?.();
        }
      } catch {
        setError("Could not update access. Try again.");
      }
    });
  }

  return (
    <>
      <button className="button secondary" type="button" onClick={() => dialog.current?.showModal()}><UserPlus size={16} /> Share</button>
      <dialog className="dialog" ref={dialog} aria-labelledby="share-title">
        <div className="dialog-heading">
          <h2 id="share-title">Share document</h2>
          <button className="icon-button" type="button" aria-label="Close sharing" onClick={() => dialog.current?.close()}><X size={19} /></button>
        </div>
        <p>Invite someone by their workspace email and choose what they can do.</p>
        {collaborators.length > 0 && <ul className="share-list">
          {collaborators.map((account) => (
            <li key={account._id}>
              <span>{account.name}</span>
              <select aria-label={`Access for ${account.name}`} value={account.role} disabled={busy} onChange={(event) => {
                const role = event.target.value as ShareRole;
                updateAccess(() => changeDocumentAccess(id, account._id, role));
              }}>
                <option value="viewer">Can view</option>
                <option value="editor">Can edit</option>
              </select>
              <button className="icon-button" type="button" aria-label={`Remove access for ${account.name}`} title="Remove access"
                disabled={busy} onClick={() => updateAccess(() => changeDocumentAccess(id, account._id, null))}><X size={16} /></button>
            </li>
          ))}
        </ul>}
        <form className="dialog-form" action={() => {
          updateAccess(() => shareDocument(id, email, inviteRole), () => setEmail(""));
        }}>
          <label htmlFor="recipient">Workspace email</label>
          <input id="recipient" name="recipient" type="email" maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} readOnly={busy} required />
          <label htmlFor="invite-role">Permission</label>
          <select id="invite-role" value={inviteRole} onChange={(event) => setInviteRole(event.target.value as ShareRole)} disabled={busy}>
            <option value="viewer">Can view</option>
            <option value="editor">Can edit</option>
          </select>
          <button className="button primary" disabled={busy}>{busy ? "Updating…" : inviteRole === "editor" ? "Invite to edit" : "Invite to view"}</button>
        </form>
        {status && <p role="status">{status}</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
      </dialog>
    </>
  );
}
