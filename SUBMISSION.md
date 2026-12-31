# AJAIA Documents submission

## Product and source

- [Live product](https://ajaia-assessment-olive.vercel.app/)
- [Source repository](https://github.com/zas512/AJAIA-assessment)
- [Local setup and test instructions](README.md)

## What to test

1. **Sign up.** Open the live product and choose **Create an account**. Enter a name, a unique email address, and a password with at least eight characters. Your account opens directly to **My documents**.
2. **Check sign-in persistence.** Close the tab and reopen the live link in the same browser profile. You should still be signed in. A session lasts up to seven days or until you sign out.
3. **Create, rename, and edit.** Choose **New document**, enter a title, and add a heading, formatted text, and a list. Click **Save**. Edit the title and click the checkmark to confirm it, or the X to cancel the edit. Close and reopen the document from **My documents** to check the saved title and formatting.
4. **Create a second account.** Open the live product in a private browser window and sign up with a different email. Try opening the first account’s document URL. It should be unavailable until the owner shares it.
5. **Share and collaborate.** In the first account, open the document, select **Share**, enter the second account’s email, and choose **Invite to edit**. In the second account, open **Shared with me**, edit the document, and click **Save**. Reopen it in the first account to see the edit. Each account can create separate drafts under **My documents**.
6. **Try import and export.** Select **Import text** and upload a UTF-8 `.txt` file up to 100 KB. Open the resulting document, then use **Download** to export the saved version to PDF or Word (.docx).
7. **Change your password.** Open the account menu and select **Change password**. Set a new password, sign out, and sign back in with it. Verify that your owned and shared documents are still available.

## Scope

The app supports document creation, renaming, rich-text editing, persistent storage, text import, and invitations. Invited collaborators can edit. Owners control the title and sharing. Collaboration uses explicit saves and detects conflicting revisions.

## Materials to add before submitting

- Architecture note
- AI workflow note
- Text file with the 3–5 minute Loom walkthrough URL

Package the materials in one Google Drive folder with this file, the source code, and the README.
