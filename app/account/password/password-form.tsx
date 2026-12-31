"use client";

import { useActionState } from "react";
import { changePassword } from "./actions";

export function PasswordForm({ accountId }: { accountId: string }) {
  const [state, action, pending] = useActionState(changePassword, {}, "/account/password");

  return (
    <form className="login-form" action={action}>
      <input type="hidden" name="account" value={accountId} />
      <label htmlFor="new-password">New password</label>
      <input id="new-password" name="password" type="password" autoComplete="new-password"
        minLength={8} maxLength={256} aria-describedby="new-password-hint" required />
      <p className="input-hint" id="new-password-hint">Use at least 8 characters.</p>
      {state.error && <p className="form-error" role="alert">{state.error}</p>}
      {state.saved && <p className="notice" role="status">Password updated. Other sessions were signed out.</p>}
      <button type="submit" className="button primary" disabled={pending}>{pending ? "Updating…" : "Update password"}</button>
    </form>
  );
}
