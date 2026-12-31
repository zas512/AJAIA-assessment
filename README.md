# AJAIA Documents

## Run locally

1. Use Node.js 22.18 or newer and run `npm install`.
2. Copy `.env.example` to `.env.local` and set `MONGODB_URI`. The database defaults to `ajaia`.
3. Run `npm run dev` and open [localhost:3000](http://localhost:3000/).

Select **Create an account** on the sign-in page to register with a name, email, and password. Registration signs you in and opens your own workspace. Sessions persist across browser restarts for up to seven days. Other users can invite you by your registered email.

Open your account menu and choose **Change password** to set a new password. The current browser stays signed in and other sessions end immediately.

## Try an invitation

1. Create an account and save a new document, or start with **Import text**.
2. Create a second account in a private browser window. In the first account, select **Share**, enter the second account’s email, choose **Can edit**, and select **Invite to edit**.
3. In the second account, open **Shared with me**, edit the document, and save.
4. Reopen the document in the first account to see the edit. Owners manage titles and invitations.

Invitations grant in-app access immediately. Collaborators edit the same saved document. If someone saves a newer revision first, the app asks the other editor to reopen instead of overwriting that revision.

Owners can also grant **Can view** access, change roles, or remove access from **Share**. Viewers can open and download the document. The initials in the editor header show who has access and their roles.

## Import and download documents

**Import text** creates an editable document from UTF-8 text (`.txt`) or Markdown (`.md`) up to 100 KB, or Word (`.docx`) up to 500 KB. Markdown and Word imports preserve supported text, headings, emphasis, and lists.

Open a saved document and choose **Download** to export PDF, Word, Markdown, or plain text. Owners and anyone with access can download the last saved version.

## Checks

Run `npm test` with MongoDB configured to verify document access and file conversion. The access test creates two independent drafts and cleans up its fixtures. Run `npm run build` to check the production build.
