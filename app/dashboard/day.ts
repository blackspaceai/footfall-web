"use client";

/* Words and numbers for one shop: money, phone numbers, and dates in the
   shop's own time zone, whatever the computer is set to. */

import { useMemo } from "react";
import { useBusiness } from "@/lib/business-context";

export type Booking = {
  id: string;
  start_ts: string;
  end_ts: string;
  status: "confirmed" | "completed" | "no_show" | "cancelled";
  source?: string;
  customer_id: string;
  customer_name: string | null;
  customer_phone: string;
  service_id: string;
  service_name: string;
  staff_id: string | null;
  staff_name: string | null;
  price_minor: number;
};
export type Staff = { id: string; name: string; is_active: boolean; tier_label: string | null; price_delta_minor: number };
export type Service = {
  id: string;
  name: string;
  price_minor: number;
  duration_minutes: number;
  is_active: boolean;
  item_type: "service" | "product";
  category: string | null;
  rebook_days: number | null;
};

export const BLOCKED = "Blocked time";
export const isBlock = (b: Booking) => b.service_name === BLOCKED;
export const who = (b: { customer_name: string | null; customer_phone: string }) => b.customer_name ?? phone(b.customer_phone);
export const money = (minor: number) => (minor === 0 ? "Free" : `₹${(minor / 100).toLocaleString("en-IN")}`);
export const some = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** "919876500012" to "+91 98765 00012". */
export function phone(p: string | null | undefined): string {
  const d = (p ?? "").replace(/\D/g, "");
  if (d.length === 12 && d.startsWith("91")) return `+91 ${d.slice(2, 7)} ${d.slice(7)}`;
  return d ? `+${d}` : "";
}

export function ago(iso: string): string {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "Now";
  if (s < 3600) return `${Math.floor(s / 60)} min`;
  if (s < 86400) return `${Math.floor(s / 3600)} h`;
  return `${Math.floor(s / 86400)} d`;
}

export const addDays = (ymd: string, n: number) => {
  const d = new Date(`${ymd}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
/** 0 = Monday, like the API. */
export const weekday = (ymd: string) => (new Date(`${ymd}T12:00:00Z`).getUTCDay() + 6) % 7;
export const minutes = (hm: string) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3, 5));
export const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

const words = (ymd: string, opts: Intl.DateTimeFormatOptions) => new Date(`${ymd}T12:00:00Z`).toLocaleDateString("en-IN", { ...opts, timeZone: "UTC" });
export const longDay = (ymd: string) => words(ymd, { weekday: "long", day: "numeric", month: "long" });
export const shortDay = (ymd: string) => words(ymd, { weekday: "short", day: "numeric", month: "short" });

export function useShopTime() {
  const { business } = useBusiness();
  const tz = business?.timezone ?? "Asia/Kolkata";
  return useMemo(() => {
    const at = (ts: string | Date, opts: Intl.DateTimeFormatOptions, locale = "en-IN") => new Date(ts).toLocaleTimeString(locale, { ...opts, timeZone: tz });
    const ymd = (ts: string | Date) => new Date(ts).toLocaleDateString("en-CA", { timeZone: tz });
    const today = () => ymd(new Date());
    return {
      tz,
      ymd,
      today,
      /** "4:00 pm" */
      time: (ts: string | Date) => at(ts, { hour: "numeric", minute: "2-digit" }).toLowerCase().replace(/\s/, "\u00a0"),
      /** "16:00" */
      hm: (ts: string | Date) => at(ts, { hour: "2-digit", minute: "2-digit" }, "en-GB"),
      min: (ts: string | Date) => minutes(at(ts, { hour: "2-digit", minute: "2-digit" }, "en-GB")),
      /** "today", "tomorrow", "Fri, 2 Jan" */
      when: (day: string) => {
        const t = today();
        return day === t ? "today" : day === addDays(t, 1) ? "tomorrow" : day === addDays(t, -1) ? "yesterday" : shortDay(day);
      },
    };
  }, [tz]);
}
