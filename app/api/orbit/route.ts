import { NextResponse } from "next/server";
import { BLACKSPACE_URL } from "@/lib/handoff";
import { accountConfiguredServer, accountToken } from "@/lib/supabase/server";

// What Orbit has for the person signed in, for Footfall's menu and Today.
// Asked from here, never the browser, and only once the one login is on.
// If Orbit is slow or down, Footfall carries on without it.

const API = process.env.ORBIT_API_URL;

export const dynamic = "force-dynamic";

export async function GET() {
  // `on`: whether to offer Orbit at all. `known`: whether Orbit answered, so a
  // slow moment never looks like "you don't have Orbit".
  const base = { on: false, known: false, active: false, url: BLACKSPACE_URL };
  const token = accountConfiguredServer && API ? await accountToken() : null;
  if (!token) return NextResponse.json(base);
  try {
    const res = await fetch(`${API}/api/v1/summary`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) throw new Error(String(res.status));
    return NextResponse.json({ ...(await res.json()), on: true, known: true, url: BLACKSPACE_URL });
  } catch {
    return NextResponse.json({ ...base, on: true });
  }
}
