"use client";

/* The shop's day and what needs a person, in one call, for the menu, the
   header and Today. And Orbit's half, for someone who has both. */

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { api } from "./api";
import { useBusiness } from "./business-context";
import type { DayBooking } from "@/app/bx/kit";

export type FootfallNeed = { id: string; kind: "chat" | "connect" | "alert"; title: string; text: string };
export type OrbitNeed = { id: string; kind: "post" | "comment" | "connect"; title: string; text: string; image: string | null };
export type Summary = {
  business: { id: string; is_live: boolean; whatsapp: boolean };
  day: { now: number; opens: number | null; closes: number | null; staff: number; bookings: DayBooking[] };
  needs: FootfallNeed[];
  /** All of them; `needs` has only the longest waits. */
  chats_waiting: number;
};
export type Orbit = {
  /** We've had an answer about the rest of this, whatever it was. */
  asked?: boolean;
  /** The one login is on, so Orbit can be offered. */
  on: boolean;
  /** Orbit answered. When it didn't, say nothing about it. */
  known: boolean;
  active: boolean;
  url: string;
  workspace?: { id: string; name: string; accent: string | null; photo: string | null };
  scheduled?: number;
  needs?: OrbitNeed[];
  /** All of them, by kind; `needs` has only the first few of each. */
  waiting?: Record<OrbitNeed["kind"], number>;
};

export const orbitWaiting = (o: Orbit) => (o.waiting ? o.waiting.post + o.waiting.comment + o.waiting.connect : o.needs?.length);

/** One of Orbit's pages, from here: signed in on arrival. */
export const orbitPage = (orbit: Orbit, path: string) => `${orbit.url}/auth/open?to=${encodeURIComponent(path)}`;

const NO_ORBIT: Orbit = { on: false, known: false, active: false, url: "https://blackspace.ai" };
const HAS_ORBIT = "footfall.hasOrbit";

type Ctx = { summary: Summary | null; failed: boolean; orbit: Orbit; reload: () => void };
const SummaryCtx = createContext<Ctx | null>(null);

export function SummaryProvider({ children }: { children: React.ReactNode }) {
  const { business } = useBusiness();
  const [summary, setSummary] = useState<Summary | null>(null);
  const [failed, setFailed] = useState(false);
  const [orbit, setOrbit] = useState<Orbit>(NO_ORBIT);
  const id = business?.id;

  // Only the latest question's answer counts: a slow one about the shop just
  // left would show its customers under this shop's name.
  const asking = useRef(0);
  const reload = useCallback(() => {
    if (!id) return;
    const mine = ++asking.current;
    api<Summary>(`summary?business_id=${id}`)
      .then((s) => {
        if (mine !== asking.current) return;
        setSummary(s);
        setFailed(false);
      })
      .catch(() => mine === asking.current && setFailed(true));
  }, [id]);

  useEffect(() => {
    setSummary(null);
    reload();
    const tick = () => document.visibilityState === "visible" && reload();
    const t = setInterval(tick, 30_000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [reload]);

  useEffect(() => {
    let alive = true;
    const load = () =>
      fetch("/api/orbit")
        .then((r) => r.json() as Promise<Orbit>)
        .then((o) => {
          if (!alive) return;
          // Orbit didn't answer: keep it in the menu if it was there last time.
          const had = localStorage.getItem(HAS_ORBIT) === "1";
          if (o.known) localStorage.setItem(HAS_ORBIT, o.active ? "1" : "0");
          setOrbit({ ...o, asked: true, active: o.on && !o.known ? had : o.active });
        })
        .catch(() => alive && setOrbit((o) => ({ ...o, asked: true })));
    load();
    const t = setInterval(() => document.visibilityState === "visible" && load(), 120_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  const value = useMemo(() => ({ summary, failed, orbit, reload }), [summary, failed, orbit, reload]);
  return <SummaryCtx.Provider value={value}>{children}</SummaryCtx.Provider>;
}

export function useSummary(): Ctx {
  const ctx = useContext(SummaryCtx);
  if (!ctx) throw new Error("useSummary must be used inside SummaryProvider");
  return ctx;
}
