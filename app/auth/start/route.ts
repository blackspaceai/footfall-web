import { NextRequest, NextResponse } from "next/server";
import { BLACKSPACE_URL, HANDOFF_COOKIE, handoffCookie, THEN_COOKIE, thenCookie } from "@/lib/handoff";
import { goTo } from "@/lib/safe-next";
import { accountConfiguredServer, sessionToken } from "@/lib/supabase/server";

// "Open Footfall" in Orbit lands here. Already signed in: straight in.
// Otherwise ask blackspace.ai, where they are signed in, to vouch for them.
// The note we leave in this browser has to come back with the answer, so a
// link made by someone else can't sign a person into the wrong account.
// ?then=orbit: they picked both, so Orbit's setup comes after this one.
export async function GET(req: NextRequest) {
  const both = req.nextUrl.searchParams.get("then") === "orbit";
  const remember = (res: NextResponse) => {
    if (both) res.cookies.set(THEN_COOKIE, "orbit", thenCookie);
    return res;
  };
  if (!accountConfiguredServer) return goTo("/login");
  if (await sessionToken()) return remember(goTo("/dashboard"));

  const state = crypto.randomUUID();
  const to = new URL("/auth/continue", BLACKSPACE_URL);
  to.searchParams.set("app", "footfall");
  to.searchParams.set("state", state);
  const res = NextResponse.redirect(to);
  res.cookies.set(HANDOFF_COOKIE, state, handoffCookie(300));
  return remember(res);
}
