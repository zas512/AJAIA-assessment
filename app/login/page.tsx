import { Files } from "lucide-react";
import { redirect } from "next/navigation";
import { activeAccount, loginDestination } from "../lib/accounts";
import { LoginForm } from "./login-form";

export default async function LoginPage({ searchParams }: {
  searchParams: Promise<{ next?: string }>;
}) {
  const destination = loginDestination((await searchParams).next);
  const account = await activeAccount().catch(() => null);
  if (account) redirect(destination);

  return (
    <main className="login-view">
      <div className="login-panel">
        <div className="brand"><span className="brand-mark"><Files size={18} /></span> AJAIA</div>
        <h1>Sign in to AJAIA</h1>
        <p>Use your workspace account to open your documents and invitations.</p>
        <LoginForm destination={destination} />
      </div>
    </main>
  );
}
