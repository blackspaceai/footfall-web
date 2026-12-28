import { NextRequest, NextResponse } from "next/server";
import { BLACKSPACE_URL } from "@/lib/handoff";
import { accountConfiguredServer, accountToken } from "@/lib/supabase/server";

// "Open Orbit": blackspace.ai asks who this is, and gets back a pass that works
// once. Only blackspace.ai can make one, so our server asks it to, with this
// person's token. No pass (not signed in here, or it said no) is an answer too:
// they sign in over there. `state` is blackspace.ai's own note.
export async function GET(req: NextRequest) {
  const state = req.nextUrl.searchParams.get("state");
  if (!accountConfiguredServer || !state || !/^[\w-]{16,64}$/.test(state)) return new NextResponse("Not found", { status: 404 });

  const to = new URL("/auth/finish", BLACKSPACE_URL);
  to.searchParams.set("state", state);
  const pass = await passFor(await accountToken());
  if (pass) to.searchParams.set("pass", pass);
  return new NextResponse(null, { status: 307, headers: { Location: to.href, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
}

async function passFor(token: string | null): Promise<string | null> {
  if (!token) return null;
  try {
    const res = await fetch(new URL("/api/auth/pass", BLACKSPACE_URL), {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    return res.ok ? ((await res.json()) as { pass?: string }).pass ?? null : null;
  } catch {
    return null;
  }
}
