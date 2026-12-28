import { NextRequest, NextResponse } from "next/server";
import { HANDOFF_COOKIE, handoffCookie } from "@/lib/handoff";
import { accountConfiguredServer, accountServer, endOldLogin } from "@/lib/supabase/server";

// Back from blackspace.ai with a pass that works once.
export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const pass = searchParams.get("pass");
  const state = searchParams.get("state");
  const asked = req.cookies.get(HANDOFF_COOKIE)?.value;

  let to = "/login?problem=orbit";
  if (accountConfiguredServer && pass && state && asked === state) {
    const { error } = await (await accountServer()).auth.verifyOtp({ type: "email", token_hash: pass });
    if (!error) {
      await endOldLogin();
      to = "/dashboard";
    }
  }
  const res = new NextResponse(null, { status: 307, headers: { Location: to } });
  res.cookies.set(HANDOFF_COOKIE, "", handoffCookie(0));
  // The pass is in this address: keep it out of the next page's referrer.
  res.headers.set("Referrer-Policy", "no-referrer");
  res.headers.set("Cache-Control", "no-store");
  return res;
}
