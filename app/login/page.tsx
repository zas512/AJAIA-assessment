import { Files } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { activeAccount, loginDestination } from "../lib/accounts";
import { LoginForm } from "./login-form";

export default async function LoginPage({ searchParams }: {
  searchParams: Promise<{ next?: string; created?: string; passwordUpdated?: string }>;
}) {
  const query = await searchParams;
  const destination = loginDestination(query.next);
  const account = await activeAccount().catch(() => null);
  if (account) redirect(destination);

  return (
    <main className="login-view">
      <div className="login-panel">
        <div className="brand"><span className="brand-mark"><Files size={18} /></span> AJAIA</div>
        <h1>Sign in to AJAIA</h1>
        <p>Use your workspace account to open your documents and invitations.</p>
        {query.created === "1" && <p className="notice" role="status">Your account is ready. Sign in to continue.</p>}
        {query.passwordUpdated === "1" && <p className="notice" role="status">Password updated. Sign in with your new password.</p>}
        <LoginForm destination={destination} />
        <p className="account-link">New to AJAIA? <Link href="/signup">Create an account</Link></p>
      </div>
    </main>
  );
}
