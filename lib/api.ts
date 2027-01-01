"use client";

export class LoginRequired extends Error {}

/** A failed API call. Sign-up errors carry a machine-readable `code`
    (already_claimed, similar_exists, phone_taken, …) plus extra fields. */
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string | null,
    message: string,
    public data: Record<string, unknown> = {},
  ) {
    super(message);
  }
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const resp = await fetch(`/api/f/${path}`, {
    ...init,
    // A file sets its own type, with the boundary in it.
    headers: init?.body instanceof FormData ? init.headers : { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  if (resp.status === 401) {
    window.location.href = "/login";
    throw new LoginRequired("login required");
  }
  if (!resp.ok) {
    let detail: unknown = resp.statusText;
    try {
      detail = (await resp.json()).detail ?? detail;
    } catch {}
    if (detail && typeof detail === "object" && "message" in detail) {
      const d = detail as Record<string, unknown>;
      throw new ApiError(resp.status, (d.code as string) ?? null, String(d.message), d);
    }
    throw new ApiError(
      resp.status,
      null,
      typeof detail === "string" ? detail : JSON.stringify(detail),
    );
  }
  if (resp.status === 204) return undefined as T;
  return resp.json();
}

/** Why a WhatsApp message didn't send, in words for a shop owner. Meta's own
    wording ("(#131047) Re-engagement message") helps nobody. */
export function notSent(e: unknown): string {
  if (e instanceof ApiError && e.status === 502) return "WhatsApp didn’t deliver that. If they last wrote more than 24 hours ago, WhatsApp blocks it, so call them instead.";
  if (e instanceof ApiError && e.status === 409) return "Connect WhatsApp first. Then you can reply from here.";
  return (e as Error).message;
}

export type Role = "owner" | "manager" | "staff";

export type Business = {
  id: string;
  name: string;
  category: string;
  timezone: string;
  owner_wa_phone: string | null;
  is_live: boolean;
  role: Role;
  plan: string;
  verification_status: "unverified" | "pending_review" | "verified";
  google_place_id: string | null;
  place_address: string | null;
  /** Typed by the owner, or else the one on Google. */
  address: string | null;
  website: string | null;
  about: string | null;
  review_link: string | null;
  languages: string[] | null;
  agent_notes: string | null;
  /** The owner's own look: "#rrggbb", and the photo behind the app. */
  accent: string | null;
  photo: string | null;
};

export type Me = {
  user_id: string;
  phone: string | null;
  phone_verified: boolean;
  otp_available: boolean;
  otp_channels: string[];
  places_available: boolean;
  is_superadmin: boolean;
  /** Which login they used: the one shared with Orbit, or Footfall's older one. */
  login?: "blackspace" | "footfall";
};

export async function createBusiness(input: {
  name: string;
  category: string;
  owner_wa_phone?: string;
  google_place_id?: string;
  places_session?: string;
  pincode?: string;
  confirm_distinct?: boolean;
}): Promise<Business> {
  return api<Business>("businesses", { method: "POST", body: JSON.stringify(input) });
}

export const rupees = (minor: number) => `₹${(minor / 100).toLocaleString("en-IN")}`;
