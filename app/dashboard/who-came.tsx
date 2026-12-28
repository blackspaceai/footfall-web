"use client";

/* Did they come? Only the owner knows, so Footfall asks. A customer hears
   "we missed you" only after "No" is pressed here, never on a guess. */

import { useCallback, useEffect, useRef, useState } from "react";
import { Trouble, Oops } from "@/app/bx/kit";
import { api } from "@/lib/api";
import { useBusiness } from "@/lib/business-context";
import { CameButtons, Person, useBookings } from "./booking-sheets";
import { type Booking, addDays, isBlock, phone, useShopTime, who } from "./day";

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

/** The honest next step after "didn't come": a message that can still be
    stopped, or a number to call because WhatsApp won't deliver one. */
export function FollowUpNote({ booking, followUp, sendAt, unnamed }: { booking: Booking; followUp: FollowUp; sendAt: string; unnamed?: boolean }) {
  const { time } = useShopTime();
  // Beside their name already: don't say it twice.
  const name = unnamed ? null : who(booking);
  if (followUp === "queued")
    return (
      <>
        {name ? `Footfall messages ${name}` : "Didn’t come. Footfall messages them"} at {time(sendAt).replace(" ", "\u00a0")} to pick a new time.
      </>
    );
  if (followUp === "call_them")
    return (
      <>
        {name ? `${name} hasn’t` : "Didn’t come. They haven’t"} written in the last 24 hours, so WhatsApp won’t deliver a message. Call{" "}
        <a className="ul" href={`tel:+${booking.customer_phone.replace(/\D/g, "")}`}>
          {phone(booking.customer_phone)}
        </a>
      </>
    );
  return <>Marked as “didn’t come”. No message goes out.</>;
}

/** `days`: the dates to ask about. Defaults to yesterday and today. `onAnswer`
    names a booking whose answer is showing here, so a list beside it can leave
    it out. */
export function WhoCame({ day, onAnswer }: { day?: string; onAnswer?: (id: string) => void }) {
  const { business } = useBusiness();
  const { version, changed, openBooking } = useBookings();
  const t = useShopTime();
  const [waiting, setWaiting] = useState<Booking[]>([]);
  const [seen, setSeen] = useState<Record<string, Booking>>({});
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const [failed, setFailed] = useState(false);
  const id = business?.id;
  const today = t.today();

  // Days can be tapped faster than they load: only the last one asked for counts.
  const asked = useRef("");
  const load = useCallback(() => {
    if (!id) return;
    const ask = `${id} ${day ?? today}`;
    asked.current = ask;
    api<Booking[]>(`businesses/${id}/bookings?on=${day ?? addDays(today, -1)}&days=${day ? 1 : 2}`)
      .then((rows) => {
        if (asked.current !== ask) return;
        const open = rows.filter((b) => !isBlock(b) && b.status === "confirmed" && new Date(b.end_ts).getTime() <= Date.now());
        setWaiting(open);
        setSeen((s) => ({ ...s, ...Object.fromEntries(open.map((b) => [b.id, b])) }));
        setFailed(false);
      })
      .catch(() => asked.current === ask && setFailed(true));
  }, [id, day, today]);
  useEffect(() => {
    setAnswers({});
    setSeen({});
    setWaiting([]);
  }, [id, day]);
  useEffect(() => {
    load();
    const timer = setInterval(load, 60_000);
    return () => clearInterval(timer);
  }, [load, version]);

  // Rows already answered stay put, so a slip can be taken back where it was made.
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
        if (status !== "confirmed") onAnswer?.(b.id);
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
    changed();
    setBusy(false);
  }

  if (rows.length === 0) return failed ? <Trouble text="We couldn’t check who still needs a “Did they come?”." onRetry={load} /> : null;

  return (
    <section className="cv rows whoc" aria-label="Did they come?">
      <div>
        <div className="grow">
          <h2>{open.length === 0 ? "Thanks, that’s everyone" : open.length > 1 ? "Did everyone come?" : "Did they come?"}</h2>
          <p className="sm" style={{ marginTop: 3 }}>
            Only the ones you say “No” to get a “we missed you” message.
          </p>
        </div>
        {open.length > 1 && (
          <button type="button" className="btn s" disabled={busy} onClick={() => answer(open, "completed")}>
            {open.length === rows.length ? "All came" : "The rest came"}
          </button>
        )}
      </div>
      {(all ? rows : rows.slice(0, SHOWN)).map((b) => {
        const a = answers[b.id];
        const date = t.ymd(b.start_ts);
        return (
          <div key={b.id}>
            {a ? (
              <Person b={b} sub={a.status === "completed" ? "Came" : <FollowUpNote booking={b} followUp={a.followUp} sendAt={a.sendAt} unnamed />} />
            ) : (
              <button type="button" className="pb" onClick={() => openBooking(b)}>
                <Person
                  b={b}
                  sub={
                    <span className="two-l">
                      {date === today || day ? "" : "Yesterday, "}
                      {t.time(b.start_ts)}, {b.service_name}
                    </span>
                  }
                />
              </button>
            )}
            {a ? (
              <button type="button" className="btn o s" disabled={busy} onClick={() => answer([b], "confirmed")}>
                Undo
              </button>
            ) : (
              <CameButtons b={b} busy={busy} onCame={() => answer([b], "completed")} onMissed={() => answer([b], "no_show")} />
            )}
          </div>
        );
      })}
      {!all && rows.length > SHOWN && (
        <button type="button" onClick={() => setAll(true)}>
          <b className="grow">Show {rows.length - SHOWN} more</b>
        </button>
      )}
      {err && <Oops>{err}</Oops>}
    </section>
  );
}
