import { NextResponse } from "next/server";
import { accountToken } from "@/lib/supabase/server";

// The shops this person runs in Orbit, to ask which one is the shop on their
// screen. Null when we can't know: one login is off, they're on Footfall's
// older login, or Orbit didn't answer. Then nothing is asked.

const API = process.env.ORBIT_API_URL;

export const dynamic = "force-dynamic";

export async function GET() {
  const token = API ? await accountToken() : null;
  if (!token) return NextResponse.json({ shops: null });
  try {
    const res = await fetch(`${API}/api/v1/shops`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
    });
    return NextResponse.json({ shops: res.ok ? await res.json() : null });
  } catch {
    return NextResponse.json({ shops: null });
  }
}
