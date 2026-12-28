"use client";

/* Find a shop on Google Maps: used when setting up, and later to link one. */

import { Oops } from "@/app/bx/kit";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";

type Suggestion = { place_id: string; name: string; secondary: string | null };
export type Listing = {
  place_id: string;
  name: string;
  address: string | null;
  phone?: string | null;
  claimed: boolean;
  business_id: string | null;
  business_name: string | null;
};

/** Google bills a search and the pick after it as one, by this id. */
export const useSearchId = () => useRef(crypto.randomUUID?.() ?? String(Date.now())).current;

export function FindListing({ session, onPick, placeholder = "Your shop’s name and area", autoFocus }: { session: string; onPick: (l: Listing) => void; placeholder?: string; autoFocus?: boolean }) {
  const [q, setQ] = useState("");
  const [found, setFound] = useState<Suggestion[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (q.trim().length < 3) return setFound(null);
    let alive = true;
    const timer = setTimeout(() => {
      setErr(null);
      api<Suggestion[]>(`places/search?q=${encodeURIComponent(q.trim())}&session=${session}`)
        .then((r) => alive && setFound(r))
        .catch((e) => alive && setErr((e as Error).message));
    }, 300);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [q, session]);

  async function pick(s: Suggestion) {
    setBusy(true);
    setErr(null);
    try {
      onPick(await api<Listing>(`places/${encodeURIComponent(s.place_id)}?session=${session}`));
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(false);
  }
  return (
    <>
      <input className="field" type="search" placeholder={placeholder} aria-label="Search Google Maps" autoComplete="off" autoFocus={autoFocus} value={q} onChange={(e) => setQ(e.target.value)} />
      {found && (
        <div className="cv rows" style={{ marginTop: 10, opacity: busy ? 0.5 : 1 }}>
          {found.length === 0 && <div className="m">Nothing found. Try the name and the area.</div>}
          {found.map((s) => (
            <button key={s.place_id} type="button" disabled={busy} onClick={() => pick(s)}>
              <span className="grow">
                <b>{s.name}</b>
                {s.secondary && <span className="sm one">{s.secondary}</span>}
              </span>
            </button>
          ))}
        </div>
      )}
      {err && <Oops>{err}</Oops>}
    </>
  );
}
