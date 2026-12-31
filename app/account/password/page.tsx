import Link from "next/link";
import { requireAccount } from "../../lib/accounts";
import { PasswordForm } from "./password-form";

export default async function ChangePasswordPage() {
  const account = await requireAccount("/account/password");

  return (
    <main className="login-view">
      <div className="login-panel">
        <h1>Change password</h1>
        <p>Signed in as {account.email}.</p>
        <PasswordForm accountId={account._id} />
        <p className="account-link"><Link href="/">Back to documents</Link></p>
      </div>
    </main>
  );
}
