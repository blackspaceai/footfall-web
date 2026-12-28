// Moving between Orbit and Footfall without signing in twice.
export const BLACKSPACE_URL = process.env.BLACKSPACE_URL ?? "https://blackspace.ai";
export const HANDOFF_COOKIE = "ff-handoff";

export function handoffCookie(maxAge: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/auth",
    // Not maxAge: Next drops a 0, and the cookie then stays.
    expires: new Date(Date.now() + maxAge * 1000),
  };
}

// Picked both products on blackspace.ai: once the shop is set up here, the
// next step is Orbit's own setup. The page reads and clears it.
export const THEN_COOKIE = "ff-then";
export const thenCookie = { httpOnly: false, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/", maxAge: 60 * 60 * 24 };
