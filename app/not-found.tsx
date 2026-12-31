import Link from "next/link";

export default function NotFound() {
  return (
    <main className="workspace route-message">
      <h1>Document unavailable</h1>
      <p>This document may not exist or may not be shared with your active demo account.</p>
      <Link className="button secondary" href="/">Back to documents</Link>
    </main>
  );
}
