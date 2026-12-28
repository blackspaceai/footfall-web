"use client";

/* Did they come? Only the owner knows, so Footfall asks. A customer hears
   "we missed you" only after "Didn't come" is pressed here, never on a guess. */

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useBusiness } from "@/lib/business-context";
import { type Booking, isBlock, todayStr, useBookings, useFmt } from "./booking-drawers";
import { Avatar, Icon, phone } from "./ui";

/* What the API says happens to the customer next. */
export type FollowUp = "queued" | "call_them" | null;
type Answer = { status: "completed" | "no_show"; followUp: FollowUp; sendAt: string };

const UNDO_MINUTES = 5;
// A busy clinic finishes twenty a day; "Everyone came" is at the top either way.
const SHOWN = 5;

export async function markBooking(id: string, status: string): Promise<FollowUp> {
  const r = await api<{ follow_up?: FollowUp }>(`bookings/${id}`, { method: "PATCH", body: JSON.stringify({ status }) });
  return r.follow_up ?? null;
}

export const sendsAt = () => new Date(Date.now() + UNDO_MINUTES * 60_000).toISOString();

/** The honest next step after "Didn't come": a message that can still be
    stopped, or a number to call because WhatsApp won't deliver one. */
export function FollowUpNote({ booking, followUp, sendAt, unnamed }: { booking: Booking; followUp: FollowUp; sendAt: string; unnamed?: boolean }) {
  const fmt = useFmt();
  // Beside their name already: don't say it twice.
  const who = unnamed ? null : (booking.customer_name ?? phone(booking.customer_phone));
  if (followUp === "queued")
    return (
      <>
        {who ? `Footfall will message ${who}` : "Didn’t come. Footfall will message them"} at {fmt.time(sendAt).replace(" ", "\u00a0")} to pick a new time.
      </>
    );
  if (followUp === "call_them")
    return (
      <>
        {who ?? "Didn’t come. They"} {who ? "hasn’t" : "haven’t"} written in the last 24 hours, so WhatsApp won’t deliver a message. Call{" "}
        <a href={`tel:+${booking.customer_phone.replace(/\D/g, "")}`}>{phone(booking.customer_phone)}</a>
      </>
    );
  return <>Marked as “Didn’t come”. No message goes out.</>;
}

const yesterdayStr = () => {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return d.toLocaleDateString("en-CA");
};

export function WhoCame({ onChange }: { onChange: () => void }) {
  const { business } = useBusiness();
  const { version } = useBookings();
  const fmt = useFmt();
  const [waiting, setWaiting] = useState<Booking[]>([]);
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [all, setAll] = useState(false);

  const load = useCallback(() => {
    if (!business) return;
    Promise.all([yesterdayStr(), todayStr()].map((on) => api<Booking[]>(`businesses/${business.id}/bookings?on=${on}`)))
      .then((days) => {
        const now = Date.now();
        setWaiting(days.flat().filter((b) => !isBlock(b) && b.status === "confirmed" && new Date(b.end_ts).getTime() <= now));
      })
      .catch(() => {});
  }, [business]);
  useEffect(() => {
    setAnswers({});
    load();
    const t = setInterval(load, 60_000);
    return () => clearInterval(t);
  }, [load, version]);

  // Rows already answered stay put, so a slip can be taken back where it was made.
  const [seen, setSeen] = useState<Record<string, Booking>>({});
  useEffect(() => setSeen((s) => ({ ...s, ...Object.fromEntries(waiting.map((b) => [b.id, b])) })), [waiting]);
  const rows = Object.values(seen)
    .filter((b) => answers[b.id] || waiting.some((w) => w.id === b.id))
    .sort((a, b) => a.start_ts.localeCompare(b.start_ts));
  const open = rows.filter((b) => !answers[b.id]);

  async function answer(list: Booking[], status: "completed" | "no_show" | "confirmed") {
    setBusy(true);
    setErr(null);
    try {
      for (const b of list) {
        const followUp = await markBooking(b.id, status);
        setAnswers((a) => {
          const next = { ...a };
          if (status === "confirmed") delete next[b.id];
          else next[b.id] = { status, followUp, sendAt: sendsAt() };
          return next;
        });
      }
    } catch (e) {
      setErr((e as Error).message);
    }
    load();
    onChange();
    setBusy(false);
  }

  if (rows.length === 0) return null;
  const day = (b: Booking) => (new Date(b.start_ts).toLocaleDateString("en-CA", { timeZone: fmt.tz }) === todayStr() ? "" : "Yesterday, ");

  return (
    <section className="card who" aria-label="Did everyone come?">
      <div className="card-h">
        <h2>{open.length === 0 ? "Thanks, that’s everyone" : rows.length === 1 ? "Did they come?" : "Did everyone come?"}</h2>
        <span className="spacer" />
        {open.length > 1 && (
          <button className="btn sm" disabled={busy} onClick={() => answer(open, "completed")}>
            <Icon name="check" size={15} /> {open.length === rows.length ? "Everyone came" : "Everyone else came"}
          </button>
        )}
      </div>
      <p className="who-why">Only people you mark “Didn’t come” get a “we missed you” message.</p>
      <ul>
        {(all ? rows : rows.slice(0, SHOWN)).map((b) => {
          const a = answers[b.id];
          return (
            <li key={b.id} className={a ? "answered" : ""}>
              <Avatar name={b.customer_name ?? b.customer_phone} size={34} />
              <div className="who-main">
                <b>{b.customer_name ?? phone(b.customer_phone)}</b>
                <small>
                  {a ? (
                    a.status === "completed" ? "Came" : <FollowUpNote booking={b} followUp={a.followUp} sendAt={a.sendAt} unnamed />
                  ) : (
                    <>
                      {day(b)}
                      {fmt.time(b.start_ts)} · {b.service_name}
                      {b.staff_name ? ` with ${b.staff_name}` : ""}
                    </>
                  )}
                </small>
              </div>
              <div className="who-do">
                {a ? (
                  <button className="btn ghost sm" disabled={busy} onClick={() => answer([b], "confirmed")}>
                    Undo
                  </button>
                ) : (
                  <>
                    <button className="btn ghost sm" disabled={busy} onClick={() => answer([b], "completed")}>
                      Came
                    </button>
                    <button className="btn ghost sm" disabled={busy} onClick={() => answer([b], "no_show")}>
                      Didn&apos;t come
                    </button>
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {!all && rows.length > SHOWN && (
        <button className="btn ghost sm who-more" onClick={() => setAll(true)}>
          Show {rows.length - SHOWN} more
        </button>
      )}
      {err && <p className="err">{err}</p>}
    </section>
  );
}
