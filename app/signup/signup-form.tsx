"use client";

import { useActionState } from "react";
import { createAccount } from "./actions";

export function SignupForm() {
  const [state, action, pending] = useActionState(createAccount, { error: "" }, "/signup");

  return (
    <form className="login-form" action={action}>
      <label htmlFor="name">Name</label>
      <input id="name" name="name" autoComplete="name" maxLength={80} required />
      <label htmlFor="email">Email</label>
      <input id="email" name="email" type="email" autoComplete="username" maxLength={254} required />
      <label htmlFor="password">Password</label>
      <input id="password" name="password" type="password" autoComplete="new-password" minLength={8} maxLength={256} aria-describedby="signup-password-hint" required />
      <p className="input-hint" id="signup-password-hint">Use at least 8 characters.</p>
      {state.error && <p className="form-error" role="alert">{state.error}</p>}
      <button className="button primary" disabled={pending}>{pending ? "Creating account…" : "Create account"}</button>
    </form>
  );
}
