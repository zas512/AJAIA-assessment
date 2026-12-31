"use client";

import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import type { JSONContent } from "@tiptap/core";
import {
  ArrowLeft, Bold, Check, Heading1, Heading2, Italic, List, ListOrdered,
  LockKeyhole, Pilcrow, Save, Underline, UserPlus, X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { saveDocument, shareDocument } from "../actions";
import { extensions } from "../lib/editor-schema";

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

type Collaborator = { _id: string; name: string; email: string; editable: boolean };

export function DocumentEditor(props: Props) {
  const [title, setTitle] = useState(props.title);
  const [revision, setRevision] = useState(props.revision);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState("");
  const [saving, startSaving] = useTransition();
  const changeCount = useRef(0);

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
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function save() {
    if (!editor || saving) return;
    const editsAtSave = changeCount.current;
    // ProseMirror attributes can have a null prototype. Send plain JSON across the server action.
    const body = JSON.stringify(editor.getJSON());
    if (!props.id) editor.setEditable(false, false);
    setError("");
    startSaving(async () => {
      try {
        const result = await saveDocument(props.id, props.viewerId, revision, props.owner ? title : null, body);
        if (result?.error) {
          setError(result.error);
          if (!props.id) editor.setEditable(true, false);
        } else if (result?.success) {
          setRevision(revision + 1);
          if (changeCount.current === editsAtSave) {
            setTitle(title.trim());
            setDirty(false);
          }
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
              if (dirty && !window.confirm("Leave without saving your changes?")) event.preventDefault();
            }}
          ><ArrowLeft size={21} /></Link>
          <div className="editor-name">
            {props.owner ? (
              <input aria-label="Document title" maxLength={120} value={title} readOnly={saving && !props.id} onChange={(event) => {
                setTitle(event.target.value);
                changed();
              }} />
            ) : <h1>{title}</h1>}
            <span className="save-status" role="status">
              {props.editable
                ? (saving ? "Saving…" : dirty || !props.id ? "Unsaved changes" : <><Check size={13} /> Saved</>)
                : <><LockKeyhole size={13} /> Read only</>}
              {!props.owner && <span className="shared-owner">Shared by {props.ownerName}</span>}
            </span>
          </div>
          {props.editable && <div className="editor-actions">
            {props.id && props.owner && <ShareButton id={props.id} initialShared={props.sharedWith} />}
            <button className="button primary" type="button" disabled={!editor || saving || (!!props.id && !dirty)} onClick={save}>
              <Save size={16} /> <span>{saving ? "Saving…" : "Save"}</span>
            </button>
          </div>}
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

function ShareButton({ id, initialShared }: {
  id: string;
  initialShared: Collaborator[];
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [shared, setShared] = useState(initialShared);
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [busy, startSharing] = useTransition();

  return (
    <>
      <button className="button secondary" type="button" onClick={() => dialog.current?.showModal()}><UserPlus size={16} /> Share</button>
      <dialog className="dialog" ref={dialog} aria-labelledby="share-title">
        <div className="dialog-heading">
          <h2 id="share-title">Share document</h2>
          <button className="icon-button" type="button" aria-label="Close sharing" onClick={() => dialog.current?.close()}><X size={19} /></button>
        </div>
        <p>Invite someone by their workspace email. This document will appear under Shared with me.</p>
        {shared.length > 0 && <ul className="share-list">
          {shared.map((account) => (
            <li key={account._id}>{account.name} <span>{account.editable ? "Can edit" : "Can view"}</span></li>
          ))}
        </ul>}
        <form className="dialog-form" action={(formData) => {
          setError("");
          setStatus("");
          const recipientEmail = String(formData.get("recipient"));
          startSharing(async () => {
            try {
              const result = await shareDocument(id, recipientEmail);
              if (result.recipient) {
                const recipient = { ...result.recipient, editable: true };
                setShared((current) => [...current.filter((account) => account._id !== recipient._id), recipient]);
                setEmail("");
                setStatus(`${recipient.name} can now edit this document.`);
              } else setError(result.error);
            } catch {
              setError("Could not share this document. Try again.");
            }
          });
        }}>
          <label htmlFor="recipient">Workspace email</label>
          <input id="recipient" name="recipient" type="email" maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} readOnly={busy} required />
          <button className="button primary" disabled={busy}>{busy ? "Inviting…" : "Invite to edit"}</button>
        </form>
        {status && <p role="status">{status}</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
      </dialog>
    </>
  );
}
