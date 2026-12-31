import { Files } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { activeAccount } from "../lib/accounts";
import { SignupForm } from "./signup-form";

export default async function SignupPage() {
  const account = await activeAccount().catch(() => null);
  if (account) redirect("/");

  return (
    <main className="login-view">
      <div className="login-panel">
        <div className="brand"><span className="brand-mark"><Files size={18} /></span> AJAIA</div>
        <h1>Create your account</h1>
        <p>Start a personal document workspace and join documents shared with your email.</p>
        <SignupForm />
        <p className="account-link">Already have an account? <Link href="/login">Sign in</Link></p>
      </div>
    </main>
  );
}
