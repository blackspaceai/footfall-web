import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";

// See client.ts: the BlackSpace account (shared with Orbit) and Footfall's
// own older login, side by side.
const OLD = [process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY] as const;
const ACCOUNT = [process.env.NEXT_PUBLIC_ACCOUNT_URL, process.env.NEXT_PUBLIC_ACCOUNT_ANON_KEY] as const;

export const accountConfiguredServer = Boolean(ACCOUNT[0] && ACCOUNT[1]);
const oldLoginConfigured = Boolean(OLD[0] && OLD[1]);

export function supabaseConfiguredServer(): boolean {
  return accountConfiguredServer || oldLoginConfigured;
}

async function serverClient([url, key]: readonly [string | undefined, string | undefined]) {
  const cookieStore = await cookies();
  return createServerClient(url!, key!, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (all) => {
        try {
          all.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Called from a Server Component — safe to ignore, middleware refreshes.
        }
      },
    },
  });
}

/** Only call it when accountConfiguredServer. */
export const accountServer = () => serverClient(ACCOUNT);

/** The signed-in person's token for the API, whichever login they used. */
export async function sessionToken(): Promise<string | null> {
  for (const login of [accountConfiguredServer && ACCOUNT, oldLoginConfigured && OLD]) {
    if (!login) continue;
    const { data } = await (await serverClient(login)).auth.getSession();
    if (data.session) return data.session.access_token;
  }
  return null;
}

/** The BlackSpace account's token, which Orbit accepts too. Null for someone
    on Footfall's older login. */
export async function accountToken(): Promise<string | null> {
  if (!accountConfiguredServer) return null;
  const { data } = await (await accountServer()).auth.getSession();
  return data.session?.access_token ?? null;
}

/** After arriving with the BlackSpace account: one login per browser. */
export async function endOldLogin(): Promise<void> {
  if (oldLoginConfigured) await (await serverClient(OLD)).auth.signOut({ scope: "local" });
}
