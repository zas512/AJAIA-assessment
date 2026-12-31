"use client";

import { FileUp, X } from "lucide-react";
import { useActionState, useRef } from "react";
import { importDocument } from "../actions";
import { checkImportFile, importFileTypes } from "../lib/file-formats";

export function ImportButton() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [state, action, busy] = useActionState(importDocument, { error: "" });

  return (
    <>
      <button type="button" className="button secondary" onClick={() => dialog.current?.showModal()}>
        <FileUp size={17} /> Import text
      </button>
      <dialog className="dialog" ref={dialog} aria-labelledby="import-title">
        <div className="dialog-heading">
          <h2 id="import-title">Import file</h2>
          <button className="icon-button" type="button" aria-label="Close import" onClick={() => dialog.current?.close()}><X size={19} /></button>
        </div>
        <p>Import UTF-8 text (.txt) or Markdown (.md) up to 100 KB, or Word (.docx) up to 500 KB.</p>
        <form action={action} className="dialog-form">
          <label htmlFor="document-file">File</label>
          <input type="file" id="document-file" name="file" accept={importFileTypes} required onChange={(event) => {
            const input = event.currentTarget;
            const file = input.files?.[0];
            input.setCustomValidity(file ? checkImportFile(file).error ?? "" : "");
          }} />
          {state.error && <p className="form-error" role="alert">{state.error}</p>}
          <button className="button primary" disabled={busy}>{busy ? "Importing…" : "Import document"}</button>
        </form>
      </dialog>
    </>
  );
}
