import type { NextRequest } from "next/server";
import { goTo, safeNext } from "@/lib/safe-next";
import { accountConfiguredServer, accountServer, endOldLogin } from "@/lib/supabase/server";

// Back from Google, or from the link in a "confirm your email" or "new
// password" email.
export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const code = searchParams.get("code");
  if (accountConfiguredServer && code) {
    const { error } = await (await accountServer()).auth.exchangeCodeForSession(code);
    if (!error) {
      await endOldLogin();
      return goTo(safeNext(searchParams.get("next")));
    }
  }
  // A "confirm your email" link opened on another device has done its job by the
  // time it gets here; only the signing in is left.
  return goTo(`/login?problem=${code && searchParams.get("from") === "email" ? "confirmed" : "link"}`);
}
