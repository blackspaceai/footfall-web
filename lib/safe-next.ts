import { NextResponse } from "next/server";

/** A page on this site to go to after signing in. '//evil.com', '/\evil.com'
    and '@evil.com' all look like paths and are other sites. */
export function safeNext(next: string | null, fallback = "/dashboard"): string {
  if (!next?.startsWith("/")) return fallback;
  try {
    const url = new URL(next, "https://footfall.invalid");
    return url.origin === "https://footfall.invalid" ? url.pathname + url.search : fallback;
  } catch {
    return fallback;
  }
}

/** Redirect within this site. By path alone: the server's idea of its own
    address can differ from the one in the browser. */
export function goTo(path: string): NextResponse {
  return new NextResponse(null, { status: 307, headers: { Location: path } });
}
