"use client";

import { loginWords } from "@/lib/login-words";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { accountConfigured, accountLogin, signIn, signUp, supabaseConfigured } from "@/lib/supabase/client";
import { AuthShell } from "./auth-shell";

type Mode = "in" | "up" | "forgot";

const WORDS: Record<Mode, { title: string; sub: string; button: string }> = {
  in: { title: "Sign in", sub: "Your bookings and messages are inside.", button: "Sign in" },
  up: { title: "Create your account", sub: "Then we find your shop and set your prices. About three minutes.", button: "Create account" },
  forgot: { title: "Forgot your password?", sub: "Type your email. We send you a link to set a new one.", button: "Send the link" },
};

const PROBLEMS: Record<string, string> = {
  confirmed: "Your email is confirmed. Sign in to go on.",
  link: "That link didn’t work. Links work once, in the browser you asked from. Try again.",
  orbit: "We couldn’t bring you over from Orbit. Sign in here with the same email and password, or with Google.",
};

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.7 1.2 9.2 3.6l6.9-6.9C35.9 2.4 30.5 0 24 0 14.6 0 6.5 5.4 2.6 13.2l8 6.2C12.4 13.7 17.7 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.500-4.800 7.200l7.700 6c4.500-4.200 6.900-10.300 6.900-17.700z" />
      <path fill="#FBBC05" d="M10.500 28.600a14.500 14.500 0 0 1 0-9.200l-8-6.200a24 24 0 0 0 0 21.600l8-6.200z" />
      <path fill="#34A853" d="M24 48c6.500 0 11.900-2.100 15.900-5.800l-7.700-6c-2.200 1.500-4.900 2.300-8.200 2.300-6.300 0-11.600-4.200-13.500-9.900l-8 6.200C6.500 42.600 14.600 48 24 48z" />
    </svg>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; error?: boolean } | null>(null);
  const words = WORDS[mode];

  useEffect(() => {
    const problem = new URLSearchParams(window.location.search).get("problem");
    if (problem && PROBLEMS[problem]) setMsg({ text: PROBLEMS[problem], error: true });
  }, []);

  function switchTo(next: Mode) {
    setMode(next);
    setMsg(null);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!supabaseConfigured) return;
    setBusy(true);
    setMsg(null);
    try {
      if (mode === "forgot") {
        const { error } = await accountLogin().auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
        });
        if (error) throw error;
        setMsg({ text: "If this email has an account, the link is on its way. Open it in this browser." });
        return;
      }
      if (mode === "up") {
        const result = await signUp(email, password);
        if (result !== "in") {
          setMode("in");
          setMsg({
            text:
              result === "exists"
                ? "This email already has a login. If you use Orbit, it’s that one. Sign in with it here."
                : "Check your email to confirm your account, then sign in.",
          });
          return;
        }
      } else {
        await signIn(email, password);
      }
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setMsg({ text: loginWords(err), error: true });
    } finally {
      setBusy(false);
    }
  }

  async function google() {
    setBusy(true);
    setMsg(null);
    const { error } = await accountLogin().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    // On success the browser is already leaving for Google.
    if (error) {
      setMsg({ text: loginWords(error), error: true });
      setBusy(false);
    }
  }

  return (
    <AuthShell title={words.title} sub={words.sub}>
      {!supabaseConfigured ? (
        <p className="msg">Sign-in isn’t set up on this copy. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local, then restart.</p>
      ) : (
        <div className="stack">
          {accountConfigured && mode !== "forgot" && (
            <>
              <button type="button" className="btn wide" onClick={google} disabled={busy}>
                <GoogleMark /> Continue with Google
              </button>
              <span className="or sm">or</span>
            </>
          )}
          <form onSubmit={submit} className="stack">
            <input className="field" type="email" autoComplete="email" placeholder="Email" aria-label="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            {mode !== "forgot" && (
              <input
                className="field"
                type="password"
                autoComplete={mode === "in" ? "current-password" : "new-password"}
                placeholder={mode === "in" ? "Password" : "Password, at least 6 characters"}
                aria-label="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={6}
                required
              />
            )}
            {msg && (
              <p className="msg" role="status" style={{ margin: 0, color: msg.error ? undefined : "#fff" }}>
                {msg.text}
              </p>
            )}
            <button className={`btn wide ${accountConfigured && mode !== "forgot" ? "o" : ""}`} disabled={busy}>
              {busy ? "One moment…" : words.button}
            </button>
          </form>
        </div>
      )}
      <div className="row under">
        <span>
          <span className="m">{mode === "in" ? "New here?" : mode === "up" ? "Have an account?" : "Remembered it?"}</span>{" "}
          <button type="button" className="lk" onClick={() => switchTo(mode === "in" ? "up" : "in")}>
            {mode === "in" ? "Create an account" : "Sign in"}
          </button>
        </span>
        {accountConfigured && mode === "in" && (
          <button type="button" className="lk" onClick={() => switchTo("forgot")}>
            Forgot password?
          </button>
        )}
      </div>
      {accountConfigured && mode === "in" && <p className="sm">Use Orbit? It’s the same login.</p>}
    </AuthShell>
  );
}
