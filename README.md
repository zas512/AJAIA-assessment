# AJAIA Documents

## Run locally

1. Use Node.js 22.18 or newer and run `npm install`.
2. Copy `.env.example` to `.env.local` and set `MONGODB_URI`. The database defaults to `ajaia`.
3. Run `npm run seed -- --save-credentials` to create the reviewer accounts. Newly generated passwords go into the Git-ignored `.env.seed.local`. Existing passwords are preserved on subsequent runs.
4. Run `npm run dev` and open [localhost:3000](http://localhost:3000/).

The seeded accounts are `morgan@ajaia.example` and `riley@ajaia.example`. To choose their initial passwords, set `SEED_MORGAN_PASSWORD` and `SEED_RILEY_PASSWORD` in your local environment before seeding. Use between 12 and 256 characters. The seeder only prints generated passwords if you omit `--save-credentials`.

## Try an invitation

1. Sign in as Morgan and save a new document. You can also import a UTF-8 `.txt` file up to 100 KB.
2. Select **Share**, enter `riley@ajaia.example`, and select **Invite to edit**.
3. Sign in as Riley in a private browser window. Open **Shared with me**, edit the document, and save.
4. Reopen the document as Morgan to see the edit. Riley can create separate drafts in **My documents**. Owners manage titles and invitations.

Invitations grant in-app access immediately. Collaborators edit the same saved document. If someone saves a newer revision first, the app asks the other editor to reopen instead of overwriting that revision. View-only grants created in the earlier demo retain view access until the owner invites that account to edit.

## Checks

Run `npm test` with MongoDB configured to verify the document access rules. The test creates two independent drafts and cleans up its fixtures. Run `npm run build` to check the production build.
