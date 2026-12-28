"use client";

/* Two logins, side by side while people move over:
   - the BlackSpace account (NEXT_PUBLIC_ACCOUNT_*), one login for Footfall
     and Orbit. Off until those are set.
   - Footfall's own login (NEXT_PUBLIC_SUPABASE_*), the only one before.
   A browser holds one of them at a time: signing in with either ends the
   other, so signing out can never uncover someone else's session. */

import { createBrowserClient } from "@supabase/ssr";
import { createClient, type Session, type SupabaseClient } from "@supabase/supabase-js";

const OLD = [process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY] as const;
const ACCOUNT = [process.env.NEXT_PUBLIC_ACCOUNT_URL, process.env.NEXT_PUBLIC_ACCOUNT_ANON_KEY] as const;

export const accountConfigured = Boolean(ACCOUNT[0] && ACCOUNT[1]);
export const oldLoginConfigured = Boolean(OLD[0] && OLD[1]);
export const supabaseConfigured = accountConfigured || oldLoginConfigured;

let old: SupabaseClient | null = null;
let account: SupabaseClient | null = null;

// isSingleton: false — the library otherwise hands back its first client for
// every project.
function oldLogin(): SupabaseClient {
  return (old ??= createBrowserClient(OLD[0]!, OLD[1]!, { isSingleton: false }));
}

/** The BlackSpace account. Only call it when accountConfigured. */
export function accountLogin(): SupabaseClient {
  return (account ??= createBrowserClient(ACCOUNT[0]!, ACCOUNT[1]!, { isSingleton: false }));
}

export async function currentSession(): Promise<Session | null> {
  for (const client of [accountConfigured && accountLogin(), oldLoginConfigured && oldLogin()]) {
    if (!client) continue;
    const { data } = await client.auth.getSession();
    if (data.session) return data.session;
  }
  return null;
}

export async function signOut(): Promise<void> {
  // "local": leaving Footfall on the shop computer must not sign the owner
  // out of Orbit, or out of Footfall on their phone.
  if (accountConfigured) await accountLogin().auth.signOut({ scope: "local" });
  if (oldLoginConfigured) await oldLogin().auth.signOut(accountConfigured ? { scope: "local" } : undefined);
}

/** The BlackSpace account first; if it doesn't know this password, the
    person's older Footfall login, which keeps working until they move. */
export async function signIn(email: string, password: string): Promise<void> {
  let error: Error | null = null;
  if (accountConfigured) {
    ({ error } = await accountLogin().auth.signInWithPassword({ email, password }));
    if (!error) {
      if (oldLoginConfigured) await oldLogin().auth.signOut({ scope: "local" });
      return;
    }
    if ((error as { code?: string }).code !== "invalid_credentials") throw error;
  }
  if (oldLoginConfigured) {
    ({ error } = await oldLogin().auth.signInWithPassword({ email, password }));
    if (!error && accountConfigured) await accountLogin().auth.signOut({ scope: "local" });
  }
  if (error) throw error;
}

/** Creates the account. "confirm": they have to open the email first.
    "exists": the email already has a login, maybe from Orbit. */
export async function signUp(email: string, password: string): Promise<"in" | "confirm" | "exists"> {
  const client = accountConfigured ? accountLogin() : oldLogin();
  const { data, error } = await client.auth.signUp({
    email,
    password,
    options: accountConfigured ? { emailRedirectTo: `${window.location.origin}/auth/callback?from=email` } : undefined,
  });
  if (error) throw error;
  if (data.session) return "in";
  return accountConfigured && data.user?.identities?.length === 0 ? "exists" : "confirm";
}

/** Proof of the old Footfall login, for connecting it to the BlackSpace
    account. Nothing is stored and nobody is signed in or out. */
export async function oldLoginToken(email: string, password: string): Promise<string> {
  const once = createClient(OLD[0]!, OLD[1]!, {
    auth: { persistSession: false, autoRefreshToken: false, storageKey: "ff-connect" },
  });
  const { data, error } = await once.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data.session.access_token;
}
