# AI workflow

## Planning

I planned the build with Claude around a two-account demo. The first milestone was creating, formatting, saving, and reopening a document. Sharing and text import followed. I chose MongoDB Atlas for persistence.

## Implementation

OpenAI Codex scaffolded the Next.js app, implemented the Tiptap editor and MongoDB persistence, and helped build account registration, invitations, and downloads. I changed the initial demo account switcher to email and password signup and asked for a separate checkmark and cancel control for title edits after trying the editor.

## Review

I asked Claude to review the implementation. In my own review afterward, I simplified some AI-generated code and fixed two bugs. I also used Deslop in Codex to identify redundant code and unused styles.

## Testing

Codex helped write the MongoDB access test and the file-conversion tests. The suite checks private access, invited edits, owner-only renaming, stale saves, formatting in imported files, and invalid file rejection. Codex also ran the production build and helped verify signup, session persistence, saved formatting, and two-account sharing in the browser and through HTTP requests. Separate two-account checks verified duplicate signup handling, password changes, and document isolation.

## Deployment

I connected the GitHub and Vercel MCP integrations so Codex could confirm the source repository, link it to Vercel, and monitor production deployments from `main`. Codex used the Vercel CLI to set the MongoDB connection string as a production secret and verified signup, document editing, and sharing on the public URL.
