# AJAIA Documents architecture

## Application

Next.js App Router serves the workspace, account pages, and Tiptap editor. Server Actions handle account and document changes. A route handler generates downloads from the saved document. Vercel deploys the GitHub `main` branch, and the public demo uses a separate database from local development.

## Data and access

MongoDB stores each document as one record with its title, Tiptap JSON, owner ID, sharing grants, revision, and last-edited timestamp. Storing the editor’s JSON preserves headings, lists, and inline formatting when a document reopens. The dashboard reads document metadata, while the editor and download route load the full content.

The server gets the account ID from the session and checks it in the document query. Owners can rename, grant viewer or editor access, change roles, and revoke access. Viewers can open and download the document. Editors can also update content. Permission changes update the sharing and editor lists in one MongoDB write, and each save checks the current grants. Email addresses are normalized and unique, and a password change keeps the account ID and document ownership intact.

Passwords are hashed with scrypt. The browser holds an opaque session cookie, and MongoDB stores its digest and expiration. Password changes rotate the current session and invalidate older sessions for that account.

## Priorities and tradeoffs

I prioritized the flow from signup to a document that a second account can edit. Explicit saves give that flow a clear success point. Each body save checks the revision and increments it in the same database update, so a stale edit cannot overwrite a newer one. Title changes are handled separately so a rename and a body edit can save independently.

Text, Markdown, and Word import all convert to the same editor schema so users can edit and share imported content immediately. Imports validate the file type, size, and resulting content. PDF, Word, Markdown, and text downloads use the last saved revision. Automated tests cover format conversion, document isolation, invitation access, owner-only renaming, and stale-save rejection.
