"use client";

/* One day at a time: a week to pick from, everyone's day side by side, and
   the list. Bookings Footfall took and ones added here look different. */

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Hero, Ic, Loading, Trouble, clock, useSay } from "@/app/bx/kit";
import { api } from "@/lib/api";
import { useBusiness } from "@/lib/business-context";
import { StateTag, useBookings } from "../booking-sheets";
import { type Booking, type Staff, addDays, hhmm, isBlock, longDay, minutes, money, some, useShopTime, weekday, who } from "../day";
import { WhoCame } from "../who-came";

type Hours = { weekday: number; opens_at: string; closes_at: string };
type Lane = { key: string; name: string; sub: string; staffId?: string; items: Booking[]; loose?: boolean };

/** Side by side when two overlap, as few rows as possible. */
function stack(items: Booking[], min: (ts: string) => number) {
  const ends: number[] = [];
  const at = [...items]
    .sort((a, b) => a.start_ts.localeCompare(b.start_ts))
    .map((b) => {
      const s = min(b.start_ts);
      let row = ends.findIndex((e) => e <= s);
      if (row < 0) row = ends.push(0) - 1;
      ends[row] = s + (new Date(b.end_ts).getTime() - new Date(b.start_ts).getTime()) / 60_000;
      return { b, s, e: ends[row], row };
    });
  return { at, rows: Math.max(1, ends.length) };
}

function Timeline({ lanes, opens, closes, now, next, onSlot, onOpen }: { lanes: Lane[]; opens: number | null; closes: number | null; now: number | null; next?: string; onSlot: (at: number, staffId?: string) => void; onOpen: (b: Booking) => void }) {
  const { min } = useShopTime();
  const box = useRef<HTMLDivElement>(null);
  const all = lanes.flatMap((l) => l.items);
  const starts = all.map((b) => min(b.start_ts));
  const lengths = all.map((b) => (new Date(b.end_ts).getTime() - new Date(b.start_ts).getTime()) / 60_000);
  const ends = starts.map((s, i) => s + lengths[i]);
  const from = Math.floor(Math.min(opens ?? 540, ...starts) / 60) * 60;
  const to = Math.ceil(Math.max(closes ?? 1260, ...ends) / 60) * 60;
  // Wide enough to read a name in the shortest visit.
  const px = Math.max(74, Math.min(170, (56 * 60) / Math.max(15, Math.min(60, ...lengths))));
  const x = (m: number) => `${((m - from) / (to - from)) * 100}%`;
  const hours = Array.from({ length: (to - from) / 60 }, (_, i) => from + i * 60);
  const showNow = now !== null && now > from && now < to;

  const start = showNow ? now! : starts.length ? Math.min(...starts) : from;
  useEffect(() => {
    if (box.current) box.current.scrollLeft = Math.max(0, ((start - from) / 60) * px - 60);
    // Only when the day changes, not every minute.
  }, [from, px, lanes.length]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="tw" ref={box}>
      <div className="lanes" style={{ minWidth: 100 + hours.length * px }}>
        <div className="la ax">
          <div />
          <div>
            {hours.map((h) => (
              <span key={h} style={{ left: x(h) }}>
                {Math.floor(h / 60) % 12 || 12} {h < 720 ? "am" : "pm"}
              </span>
            ))}
          </div>
        </div>
        {lanes.map((l) => {
          const { at, rows } = stack(l.items, min);
          const upcoming = now === null ? undefined : at.filter((i) => i.e > now).sort((a, b) => a.s - b.s)[0];
          const until = upcoming ? upcoming.s : closes;
          const gap = now !== null && !l.loose && opens !== null && until !== null && now >= opens && until - now >= 45;
          return (
            <div key={l.key} className="la">
              <div>
                <b className="one">{l.name}</b>
                <span className="sm one">{l.sub}</span>
              </div>
              <div
                className={l.loose ? "" : "slotted"}
                style={{ height: 18 + rows * 54 }}
                title={l.loose ? undefined : "Click a free spot to book it"}
                onClick={(e) => {
                  if (l.loose || (e.target as HTMLElement).closest(".ev,.fr")) return;
                  const r = e.currentTarget.getBoundingClientRect();
                  const m = from + ((e.clientX - r.left) / r.width) * (to - from);
                  onSlot(Math.floor(m / 15) * 15, l.staffId);
                }}
              >
                {gap && (
                  <button type="button" className="fr" style={{ left: `calc(${x(now!)} + 5px)`, width: `calc(${((until! - now!) / (to - from)) * 100}% - 9px)` }} onClick={() => onSlot(Math.ceil(now! / 15) * 15, l.staffId)}>
                    <Ic name="plus" size={15} weight={2} />
                    {until! - now! < 90 ? "Free" : `Free until ${upcoming ? clock(until!) : "close"}`}
                  </button>
                )}
                {showNow && <i className="nl" style={{ left: x(now!) }} />}
                {at.map(({ b, s, e, row }) => (
                  <button
                    key={b.id}
                    type="button"
                    className={`ev ${isBlock(b) ? "p bl" : ""} ${now !== null && e <= now ? "p" : ""} ${b.source === "owner" ? "own" : ""} ${b.id === next ? "x" : ""} ${b.status === "no_show" ? "ns" : ""}`}
                    style={{ left: `calc(${x(s)} + 1px)`, width: `calc(${((e - s) / (to - from)) * 100}% - 3px)`, top: 9 + row * 54, bottom: "auto", height: 54 }}
                    title={`${clock(s)}, ${isBlock(b) ? "blocked" : `${who(b)}, ${b.service_name}`}`}
                    onClick={() => onOpen(b)}
                  >
                    <b>{isBlock(b) ? "Blocked" : e - s < 90 ? shortWho(b) : who(b)}</b>
                    {clock(s).slice(0, -3)}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Who, in the width of an hour: a first name, or the end of a phone number. */
function shortWho(b: Booking) {
  const n = who(b);
  if (n.startsWith("+")) return `… ${n.slice(-5)}`;
  return n.length > 14 || minutesOf(b) < 45 ? n.split(" ")[0] : n;
}
const minutesOf = (b: Booking) => (new Date(b.end_ts).getTime() - new Date(b.start_ts).getTime()) / 60_000;

function Bookings() {
  const { business } = useBusiness();
  const { openNew, openBooking, version } = useBookings();
  const t = useShopTime();
  const say = useSay();
  const today = t.today();
  const asked = useSearchParams().get("d");
  const [date, setDate] = useState(asked && /^\d{4}-\d{2}-\d{2}$/.test(asked) ? asked : today);
  const [week, setWeek] = useState<{ start: string; rows: Booking[] } | null>(null);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [hours, setHours] = useState<Hours[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [answered, setAnswered] = useState<string[]>([]);
  const [showGone, setShowGone] = useState(false);
  const [find, setFind] = useState("");
  const [now, setNow] = useState(() => t.min(new Date()));
  const picker = useRef<HTMLInputElement>(null);
  const id = business?.id;
  const start = addDays(date, -weekday(date));
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(start, i)), [start]);

  const asking = useRef(0);
  const load = useCallback(() => {
    if (!id) return;
    setFailed(false);
    // Two weeks on, quickly: the first answer may come last.
    const mine = ++asking.current;
    api<Booking[]>(`businesses/${id}/bookings?on=${start}&days=7`)
      .then((rows) => mine === asking.current && setWeek({ start, rows }))
      .catch(() => mine === asking.current && setFailed(true));
    api<Staff[]>(`businesses/${id}/staff`).then((r) => setStaff(r.filter((s) => s.is_active))).catch(() => {});
    api<Hours[]>(`businesses/${id}/hours`).then(setHours).catch(() => {});
  }, [id, start]);
  useEffect(load, [load, version]);
  useEffect(() => {
    // New WhatsApp bookings land by themselves; the "now" line moves.
    const timer = setInterval(() => {
      setNow(t.min(new Date()));
      if (document.visibilityState === "visible") load();
    }, 60_000);
    return () => clearInterval(timer);
  }, [load, t]);
  useEffect(() => {
    setAnswered([]);
    setShowGone(false);
  }, [date]);

  const rows = week?.start === start ? week.rows : null;
  const isToday = date === today;
  const past = date < today;
  const open = hours?.find((h) => h.weekday === weekday(date));
  const opens = open ? minutes(open.opens_at) : null;
  const closes = open ? minutes(open.closes_at) : null;
  const onDay = (d: string) => (rows ?? []).filter((b) => t.ymd(b.start_ts) === d);
  const all = onDay(date);
  const shown = all.filter((b) => b.status !== "cancelled");
  const people = shown.filter((b) => !isBlock(b));
  const gone = all.filter((b) => b.status === "cancelled" && !isBlock(b));
  const ended = (b: Booking) => new Date(b.end_ts).getTime() <= Date.now();
  const left = shown.filter((b) => b.status === "confirmed" && !ended(b));
  const earlier = people.filter((b) => (b.status === "completed" || b.status === "no_show") && !answered.includes(b.id));
  // Whoever's time has begun is "now"; "next" is who comes after, as on Today.
  const begun = (b: Booking) => new Date(b.start_ts).getTime() <= Date.now();
  const next = isToday ? left.find((b) => !isBlock(b) && !begun(b)) : undefined;
  const worth = people.filter((b) => b.status !== "no_show").reduce((s, b) => s + b.price_minor, 0);
  const loose = staff.length ? shown.filter((b) => !b.staff_id) : [];

  const lanes: Lane[] = staff.length
    ? [
        ...(loose.length ? [{ key: "none", name: "Nobody yet", sub: "To assign", items: loose, loose: true }] : []),
        ...staff.map((s) => {
          const items = shown.filter((b) => b.staff_id === s.id);
          const n = items.filter((b) => !isBlock(b)).length;
          return { key: s.id, name: s.name, sub: n ? `${n} booked` : "Free", staffId: s.id, items };
        }),
        // Somebody who has since left, but still has a booking.
        ...shown
          .filter((b) => b.staff_id && !staff.some((s) => s.id === b.staff_id))
          .reduce<Lane[]>((out, b) => {
            const l = out.find((o) => o.key === b.staff_id);
            if (l) l.items.push(b);
            else out.push({ key: b.staff_id!, name: b.staff_name ?? "Left", sub: "Not taking bookings", items: [b], loose: true });
            return out;
          }, []),
      ]
    : [{ key: "all", name: "Everyone", sub: people.length ? some(people.length, "booking") : "Free", items: shown }];

  // Anyone in this week, whichever day.
  const q = find.trim().toLowerCase();
  const found = q ? (rows ?? []).filter((b) => !isBlock(b) && `${b.customer_name ?? ""} ${b.customer_phone} ${b.service_name} ${b.staff_name ?? ""}`.toLowerCase().includes(q)) : [];

  const closed = hours !== null && !open;
  const dayWord = t.when(date);
  const title = rows === null ? "Bookings" : closed && !people.length ? `Closed ${dayWord}` : `${people.length || "Nobody"} booked ${["today", "tomorrow", "yesterday"].includes(dayWord) ? dayWord : `on ${longDay(date).split(",")[0]}`}`;
  const sub = [longDay(date), worth > 0 ? `₹${(worth / 100).toLocaleString("en-IN")} booked` : closed && !people.length ? "Footfall offers customers another day" : ""].filter(Boolean).join(". ");
  const range = `${new Date(`${days[0]}T12:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short" })} to ${new Date(`${days[6]}T12:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`;

  function add(at: number, staffId?: string) {
    if (past || (isToday && at < now - 15)) return say("That time has already passed.");
    openNew({ date, time: hhmm(at), staffId });
  }

  const row = (b: Booking) => (
    <button key={b.id} type="button" className="bk" onClick={() => openBooking(b)}>
      <span className="t">{t.time(b.start_ts)}</span>
      <span>
        <b className="one">{isBlock(b) ? "Blocked time" : who(b)}</b>
        <span className="sm one c2">{[isBlock(b) ? "" : b.service_name, b.staff_name].filter(Boolean).join(", ") || "Nobody yet"}</span>
      </span>
      <span className="c m one">{isBlock(b) ? "" : b.service_name}</span>
      <span className={`c m one ${b.staff_name || !staff.length ? "" : "warn-t"}`}>{b.staff_name ?? (staff.length ? "Nobody yet" : "")}</span>
      <span className="c m n">{isBlock(b) ? "" : money(b.price_minor)}</span>
      <span>
        {b.id === next?.id ? (
          <span className="tag x">Next</span>
        ) : b.status === "confirmed" && !isBlock(b) && begun(b) && !ended(b) ? (
          <span className="tag">Now</span>
        ) : b.status !== "confirmed" ? (
          <StateTag status={b.status} />
        ) : isBlock(b) ? null : b.source === "owner" ? (
          <span className="tag">Added by you</span>
        ) : (
          <span className="tag ow">Footfall</span>
        )}
      </span>
    </button>
  );

  return (
    <>
      <Hero
        title={title}
        sub={sub}
        actions={
          past ? undefined : (
            <button type="button" className="btn" onClick={() => openNew({ date })}>
              New booking
            </button>
          )
        }
      />
      <div className="wkbar">
        <button type="button" className="ib" onClick={() => setDate(addDays(date, -7))} aria-label="The week before">
          <Ic name="back" />
        </button>
        <span className="m n">{range}</span>
        <button type="button" className="ib" onClick={() => setDate(addDays(date, 7))} aria-label="The week after">
          <Ic name="next" />
        </button>
        <span className="grow" />
        <input className="field find1" type="search" placeholder="Find in this week" aria-label="Find a booking in this week" value={find} onChange={(e) => setFind(e.target.value)} />
        {!isToday && (
          <button type="button" className="btn o s" onClick={() => setDate(today)}>
            Today
          </button>
        )}
        <button type="button" className={`btn o s ${isToday ? "" : "away"}`} aria-label="Pick a day" onClick={() => picker.current?.showPicker?.()}>
          <Ic name="calendar" size={17} />
          <span className="w">Pick a day</span>
          <input ref={picker} className="hid" type="date" tabIndex={-1} aria-label="Pick a day" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
        </button>
      </div>
      <div className="cv wk">
        {days.map((d) => {
          const n = onDay(d).filter((b) => b.status !== "cancelled" && !isBlock(b)).length;
          const shut = hours !== null && !hours.some((h) => h.weekday === weekday(d)) && n === 0;
          return (
            <button key={d} type="button" className={`${d === date ? "on" : ""} ${shut ? "shut" : ""} ${d === today ? "tod" : ""}`} aria-pressed={d === date} aria-label={longDay(d)} onClick={() => setDate(d)}>
              {new Date(`${d}T12:00:00Z`).toLocaleDateString("en-IN", { weekday: "short", timeZone: "UTC" })}
              <strong>{Number(d.slice(8))}</strong>
              <span>{rows === null ? "\u00a0" : shut ? "Closed" : <>{n}<span className="ow"> booked</span></>}</span>
            </button>
          );
        })}
      </div>

      {failed && !rows ? (
        <div className="sec">
          <Trouble text="We couldn’t load your bookings. Check your internet and try again." onRetry={load} />
        </div>
      ) : rows === null ? (
        <div className="sec">
          <Loading rows={5} />
        </div>
      ) : q ? (
        <section className="sec">
          <div className="cv rows">
            {found.length === 0 && <div className="m">Nobody by that name, number, service or team member this week.</div>}
            {days.map((d) => {
              const that = found.filter((b) => t.ymd(b.start_ts) === d);
              return that.length ? (
                <Fragment key={d}>
                  <h2 style={{ minHeight: 48 }}>{longDay(d)}</h2>
                  {that.map(row)}
                </Fragment>
              ) : null;
            })}
          </div>
        </section>
      ) : (
        <>
          {!(closed && !shown.length) && (
            <section className="cv pad sec ow">
              <div className="ph2">
                <h2>{staff.length > 1 ? "Everyone’s day" : "The day"}</h2>
                <div className="key">
                  {isToday && (
                    <span>
                      <i style={{ background: "#3a3e43" }} />
                      Earlier
                    </span>
                  )}
                  {next && (
                    <span>
                      <i style={{ background: "var(--a)" }} />
                      Next
                    </span>
                  )}
                  <span>
                    <i style={{ background: "#e9eaeb" }} />
                    Booked by Footfall
                  </span>
                  <span>
                    <i style={{ boxShadow: "inset 0 0 0 2px #ffffff8c" }} />
                    Added by you
                  </span>
                </div>
              </div>
              <Timeline lanes={lanes} opens={opens} closes={closes} now={isToday ? now : null} next={next?.id} onSlot={add} onOpen={openBooking} />
            </section>
          )}
          <section className="sec bs">
            <div className="stack">
              {(!past || left.length > 0) && (
                <div className="cv rows">
                  {left.map(row)}
                  {left.length === 0 && <div className="m">{people.length && isToday ? "Nobody else is booked today." : closed ? "You’re closed this day." : "Nobody is booked yet. WhatsApp bookings show up here on their own."}</div>}
                </div>
              )}
              {past && (earlier.length > 0 || people.length === 0) && <div className="cv rows">{earlier.length ? earlier.map(row) : <div className="m">Nobody was booked.</div>}</div>}
              {gone.length > 0 && (
                <div className="cv rows">
                  <button type="button" aria-expanded={showGone} onClick={() => setShowGone((s) => !s)}>
                    <span className="grow m">{some(gone.length, "cancelled booking")}</span>
                    <Ic name={showGone ? "x" : "down"} size={18} />
                  </button>
                  {showGone && gone.map(row)}
                </div>
              )}
            </div>
            <div className="stack">
              {date <= today && <WhoCame day={date} onAnswer={(b) => setAnswered((a) => [...a, b])} />}
              {isToday && earlier.length > 0 && (
                <div className="cv rows">
                  <div style={{ minHeight: 52 }}>
                    <h2>Earlier</h2>
                  </div>
                  {earlier.map((b) => (
                    <button key={b.id} type="button" className="slim" onClick={() => openBooking(b)}>
                      <span className="n" style={{ width: 72 }}>
                        {t.time(b.start_ts)}
                      </span>
                      <b className="grow one">{who(b)}</b>
                      <StateTag status={b.status} start={b.start_ts} />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </section>
        </>
      )}
    </>
  );
}

export default function BookingsPage() {
  return (
    <Suspense>
      <Bookings />
    </Suspense>
  );
}
