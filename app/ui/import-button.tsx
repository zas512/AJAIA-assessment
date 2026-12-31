"use client";

import { FileUp, X } from "lucide-react";
import { useActionState, useRef } from "react";
import { importText } from "../actions";

export function ImportButton() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [state, action, busy] = useActionState(importText, { error: "" });

  return (
    <>
      <button type="button" className="button secondary" onClick={() => dialog.current?.showModal()}>
        <FileUp size={17} /> Import text
      </button>
      <dialog className="dialog" ref={dialog} aria-labelledby="import-title">
        <div className="dialog-heading">
          <h2 id="import-title">Import text</h2>
          <button className="icon-button" type="button" aria-label="Close import" onClick={() => dialog.current?.close()}><X size={19} /></button>
        </div>
        <p>Upload a UTF-8 .txt file up to 100 KB to create an editable document.</p>
        <form action={action} className="dialog-form">
          <label htmlFor="text-file">Text file</label>
          <input type="file" id="text-file" name="file" accept=".txt" required />
          {state.error && <p className="form-error" role="alert">{state.error}</p>}
          <button className="button primary" disabled={busy}>{busy ? "Importing…" : "Import document"}</button>
        </form>
      </dialog>
    </>
  );
}
