"use client";

import { useActionState } from "react";
import { signIn } from "./actions";

export function LoginForm({ destination }: { destination: string }) {
  const permalink = destination === "/" ? "/login" : `/login?next=${encodeURIComponent(destination)}`;
  const [state, action, pending] = useActionState(signIn, { error: "" }, permalink);
  return (
    <form className="login-form" action={action}>
      <input type="hidden" name="next" value={destination} />
      <label htmlFor="email">Email</label>
      <input id="email" name="email" type="email" autoComplete="username" maxLength={254} required />
      <label htmlFor="password">Password</label>
      <input id="password" name="password" type="password" autoComplete="current-password" maxLength={256} required />
      {state.error && <p className="form-error" role="alert">{state.error}</p>}
      <button className="button primary" disabled={pending}>{pending ? "Signing in…" : "Sign in"}</button>
    </form>
  );
}
