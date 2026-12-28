"use client";

import { loginWords } from "@/lib/login-words";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { accountConfigured, accountLogin } from "@/lib/supabase/client";
import { AuthShell } from "../login/auth-shell";

/** Opened from the "new password" email, already signed in by its link. */
export default function ResetPasswordPage() {
  const router = useRouter();
  const [email, setEmail] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!accountConfigured) return router.replace("/login");
    accountLogin()
      .auth.getSession()
      .then(({ data }) => {
        if (data.session) setEmail(data.session.user.email ?? "");
        else router.replace("/login?problem=link");
      });
  }, [router]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    const { error } = await accountLogin().auth.updateUser({ password });
    if (error) {
      setErr(loginWords(error));
      setBusy(false);
      return;
    }
    router.push("/dashboard");
  }

  if (email === null) return null;
  return (
    <AuthShell title="Set a new password" sub={`For ${email}. It’s your password for Footfall and Orbit.`}>
      <form onSubmit={save} className="stack">
        <input className="field" type="password" autoComplete="new-password" placeholder="At least 6 characters" aria-label="New password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={6} required autoFocus />
        {err && (
          <p className="msg" role="status" style={{ margin: 0 }}>
            {err}
          </p>
        )}
        <button className="btn wide" disabled={busy}>
          {busy ? "Saving…" : "Save and open Footfall"}
        </button>
      </form>
    </AuthShell>
  );
}
