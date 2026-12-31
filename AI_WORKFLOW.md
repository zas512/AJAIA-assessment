# AI workflow

I used OpenAI Codex for planning, implementation, and verification. I also used Deslop during code review to simplify the document actions and remove unused styles and stale copy.

## Planning

I used Codex to turn the assignment into a build order centered on a two-account demo. The first milestone was a document that could be created, formatted, saved, and reopened. Sharing and text import followed. Codex initially suggested Supabase. I chose MongoDB Atlas and kept the editor, application, and deployment choices from the plan.

## Implementation

Codex scaffolded the Next.js app, implemented the Tiptap editor and MongoDB persistence, and helped build account registration, invitations, and downloads. I changed the initial demo account switcher to email and password signup and asked for a separate checkmark and cancel control for title edits after trying the editor.

I reported two issues found while using the app. Signup could send a new account back to a document it could not access, so signup now opens the workspace. A draft with a heading was rejected on save. Codex reproduced it, traced it to how editor data crossed the Server Action boundary, and changed the request to send JSON text while keeping server-side validation.

## Testing

Codex helped write and run the MongoDB access test and ran the production build. The automated test covers private access, invited edits, owner-only renaming, and conflicts from stale saves. Browser and HTTP checks exercised signup on a fresh database, sign-in persistence, formatted save and reopen, sharing between two accounts, UTF-8 import, and PDF and Word downloads. Separate two-account checks verified duplicate signup handling, password changes, and document isolation.
