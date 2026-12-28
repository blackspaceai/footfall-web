"use client";

/* Panels for adding and opening a booking, usable from every page, and a
   version number so pages load again when a booking changes. */

import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Av, Ic, Sheet, Trouble, clock, useSay, Oops } from "@/app/bx/kit";
import { api } from "@/lib/api";
import { useBusiness } from "@/lib/business-context";
import { useSummary } from "@/lib/summary";
import { BLOCKED, type Booking, type Service, type Staff, addDays, isBlock, longDay, minutes, money, phone, shortDay, useShopTime, who } from "./day";
import { FollowUpNote, type FollowUp, markBooking, sendsAt } from "./who-came";

type Draft = { date?: string; time?: string; staffId?: string; name?: string; phone?: string };
type Ctx = { openNew: (d?: Draft) => void; openBooking: (b: Booking) => void; changed: () => void; version: number };
const BookCtx = createContext<Ctx | null>(null);

export function BookingsProvider({ children }: { children: React.ReactNode }) {
  const { reload } = useSummary();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [open, setOpen] = useState<Booking | null>(null);
  const [version, setVersion] = useState(0);
  const changed = useCallback(() => {
    setVersion((v) => v + 1);
    reload();
  }, [reload]);
  const value = useMemo<Ctx>(() => ({ openNew: (d) => setDraft(d ?? {}), openBooking: setOpen, changed, version }), [changed, version]);
  return (
    <BookCtx.Provider value={value}>
      {children}
      {draft && <NewBooking draft={draft} onClose={() => setDraft(null)} onDone={changed} />}
      {open && <BookingSheet key={open.id} booking={open} onClose={() => setOpen(null)} onDone={changed} />}
    </BookCtx.Provider>
  );
}

export function useBookings(): Ctx {
  const ctx = useContext(BookCtx);
  if (!ctx) throw new Error("useBookings must be used inside BookingsProvider");
  return ctx;
}

function useCatalog() {
  const { business } = useBusiness();
  const [staff, setStaff] = useState<Staff[] | null>(null);
  const [services, setServices] = useState<Service[] | null>(null);
  // "Couldn't ask" is not "has none".
  const [failed, setFailed] = useState(false);
  const id = business?.id;
  const load = useCallback(() => {
    if (!id) return;
    setFailed(false);
    Promise.all([api<Staff[]>(`businesses/${id}/staff`), api<Service[]>(`businesses/${id}/services`)])
      .then(([people, items]) => {
        setStaff(people.filter((s) => s.is_active));
        setServices(items.filter((s) => s.is_active && s.item_type !== "product" && s.name !== BLOCKED));
      })
      .catch(() => setFailed(true));
  }, [id]);
  useEffect(load, [load]);
  return { staff, services, failed, retry: load };
}

/* ---------- when, and with whom ---------- */

type Free = { time: string; staff_ids: string[] };
export type Slot = { date: string; time: string; staffId: string };

/** A day, then the times somebody is really free. Any other time can still be
    typed, for the customer already sitting in the chair. */
function PickTime({ serviceId, staff, slot, onSlot, moving }: { serviceId: string; staff: Staff[]; slot: Slot; onSlot: (s: Slot) => void; moving?: string }) {
  const { business } = useBusiness();
  const { today } = useShopTime();
  const [free, setFree] = useState<Free[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [again, setAgain] = useState(0);
  const [exact, setExact] = useState(false);
  const date = useRef<HTMLInputElement>(null);
  const id = business?.id;

  useEffect(() => {
    if (!id || !serviceId) return;
    let alive = true;
    setFree(null);
    setFailed(false);
    api<Free[]>(`businesses/${id}/free-times?service_id=${serviceId}&on=${slot.date}${moving ? `&moving=${moving}` : ""}`)
      .then((r) => alive && setFree(r))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [id, serviceId, slot.date, moving, again]);

  const first = today();
  const days = [0, 1, 2, 3, 4, 5].map((n) => addDays(first, n));
  const later = !days.includes(slot.date);
  const times = (free ?? []).filter((f) => !slot.staffId || !f.staff_ids.length || f.staff_ids.includes(slot.staffId));
  const at = times.find((f) => f.time === slot.time);
  // Nobody is offered for a time they can't do.
  const busy = (s: Staff) => !!slot.time && !!free && free.some((f) => f.time === slot.time && f.staff_ids.length > 0 && !f.staff_ids.includes(s.id));

  return (
    <>
      <span className="lab">Day</span>
      <div className="chips">
        {days.map((d, i) => (
          <button key={d} type="button" className={`chip ${d === slot.date ? "on" : ""}`} aria-pressed={d === slot.date} onClick={() => onSlot({ ...slot, date: d, time: "" })}>
            {i === 0 ? "Today" : i === 1 ? "Tomorrow" : shortDay(d).replace(",", "")}
          </button>
        ))}
        <button type="button" className={`chip ${later ? "on" : ""}`} aria-pressed={later} onClick={() => date.current?.showPicker?.()}>
          {later ? shortDay(slot.date) : "Another day"}
          <input ref={date} className="hid" type="date" tabIndex={-1} aria-label="Another day" min={first} value={slot.date} onChange={(e) => e.target.value && onSlot({ ...slot, date: e.target.value, time: "" })} />
        </button>
      </div>

      {staff.length > 0 && (
        <>
          <span className="lab">With</span>
          <div className="chips">
            <button type="button" className={`chip ${slot.staffId ? "" : "on"}`} aria-pressed={!slot.staffId} onClick={() => onSlot({ ...slot, staffId: "" })}>
              Anyone free
            </button>
            {staff.map((s) => (
              <button key={s.id} type="button" className={`chip ${slot.staffId === s.id ? "on" : ""} ${busy(s) ? "dim" : ""}`} aria-pressed={slot.staffId === s.id} onClick={() => onSlot({ ...slot, staffId: s.id, time: busy(s) ? "" : slot.time })}>
                {s.name}
              </button>
            ))}
          </div>
        </>
      )}

      <span className="lab">Time</span>
      {exact ? (
        <div className="row">
          <input className="field" type="time" aria-label="Exact time" value={slot.time} onChange={(e) => onSlot({ ...slot, time: e.target.value })} autoFocus />
          <button type="button" className="btn o" onClick={() => setExact(false)}>
            Free times
          </button>
        </div>
      ) : failed ? (
        <Trouble text="We couldn’t check who is free." onRetry={() => setAgain((n) => n + 1)} />
      ) : free === null ? (
        <span className="sk" style={{ width: "70%", margin: "15px 0" }} />
      ) : (
        <div className="chips times">
          {times.map((f) => (
            <button key={f.time} type="button" className={`chip n ${f === at ? "on" : ""}`} aria-pressed={f === at} onClick={() => onSlot({ ...slot, time: f.time })}>
              {clock(minutes(f.time))}
            </button>
          ))}
          {times.length === 0 && (
            <p className="m" style={{ width: "100%" }}>
              {slot.staffId ? `${staff.find((s) => s.id === slot.staffId)?.name ?? "That person"} has no free time that day.` : "Nobody is free that day, or you’re closed."}
            </p>
          )}
          <button type="button" className={`chip ${slot.time && !at ? "on" : ""}`} onClick={() => setExact(true)}>
            {slot.time && !at ? clock(minutes(slot.time)) : "Exact time"}
          </button>
        </div>
      )}
    </>
  );
}

function NewBooking({ draft, onClose, onDone }: { draft: Draft; onClose: () => void; onDone: () => void }) {
  const { business } = useBusiness();
  const { staff, services, failed, retry } = useCatalog();
  const { today, when } = useShopTime();
  const say = useSay();
  const [serviceId, setServiceId] = useState("");
  const [slot, setSlot] = useState<Slot>({ date: draft.date ?? today(), time: draft.time ?? "", staffId: draft.staffId ?? "" });
  const [tel, setTel] = useState(draft.phone ?? "");
  const [name, setName] = useState(draft.name ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const svc = services?.find((s) => s.id === serviceId);
  useEffect(() => setErr(null), [tel, slot, serviceId]);

  useEffect(() => {
    if (services?.length && !services.some((s) => s.id === serviceId)) setServiceId(services[0].id);
  }, [services, serviceId]);

  async function submit() {
    if (!business) return;
    if (tel.replace(/\D/g, "").length < 10) return setErr("Add their WhatsApp number, all 10 digits.");
    if (!slot.time) return setErr("Pick a time.");
    setBusy(true);
    setErr(null);
    try {
      const b = await api<Booking>(`businesses/${business.id}/bookings`, {
        method: "POST",
        body: JSON.stringify({
          service_id: serviceId,
          staff_id: slot.staffId || null,
          date: slot.date,
          time: slot.time,
          customer_phone: tel.trim(),
          customer_name: name.trim() || null,
        }),
      });
      onDone();
      onClose();
      const typed = name.trim();
      const kept = typed && b.customer_name && b.customer_name !== typed;
      say(`${who(b)} is booked for ${when(slot.date)} at ${clock(minutes(slot.time))}${b.staff_name ? ` with ${b.staff_name}` : ""}.${kept ? ` That number is already saved as ${b.customer_name}.` : ""}`);
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }

  if (failed)
    return (
      <Sheet title="New booking" onClose={onClose}>
        <Trouble text="We couldn’t load your services. Check your internet and try again." onRetry={retry} />
      </Sheet>
    );

  if (services && !services.length)
    return (
      <Sheet title="New booking" onClose={onClose}>
        <p className="m">Add a service first, with its price and how long it takes. Then you can book people into it.</p>
        <Link href="/dashboard/services" className="btn" style={{ marginTop: 18, alignSelf: "start" }} onClick={onClose}>
          Add a service
        </Link>
      </Sheet>
    );

  return (
    <Sheet
      title="New booking"
      onClose={onClose}
      foot={
        <>
          {err && <p className="msg wide">{err}</p>}
          <button type="button" className="btn" disabled={busy || !serviceId} onClick={submit}>
            {busy ? "Booking…" : slot.time ? `Book for ${clock(minutes(slot.time))}` : "Book"}
          </button>
        </>
      }
    >
      <label className="lab" htmlFor="nb-name" style={{ marginTop: 6 }}>
        Customer
      </label>
      <div className="stack">
        <input id="nb-name" className="field" placeholder="Name" autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} />
        <input className="field" type="tel" inputMode="tel" placeholder="WhatsApp number" aria-label="WhatsApp number" autoComplete="off" value={tel} onChange={(e) => setTel(e.target.value)} />
      </div>
      <p className="sm" style={{ marginTop: 8 }}>
        So Footfall knows them when they write to you.
      </p>

      <span className="lab">What for</span>
      {!services ? (
        <span className="sk" style={{ width: "60%", margin: "15px 0" }} />
      ) : services.length <= 6 ? (
        <div className="chips">
          {services.map((s) => (
            <button key={s.id} type="button" className={`chip ${s.id === serviceId ? "on" : ""}`} aria-pressed={s.id === serviceId} onClick={() => setServiceId(s.id)}>
              {s.name}
            </button>
          ))}
        </div>
      ) : (
        <select className="field" aria-label="Service" value={serviceId} onChange={(e) => setServiceId(e.target.value)}>
          {services.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      )}
      {svc && (
        <p className="sm" style={{ marginTop: 8 }}>
          {svc.duration_minutes} minutes, {money(svc.price_minor)}
        </p>
      )}
      {serviceId && <PickTime serviceId={serviceId} staff={staff ?? []} slot={slot} onSlot={setSlot} />}
    </Sheet>
  );
}

/* ---------- one booking ---------- */

const STATE = { confirmed: ["Booked", ""], completed: ["Came", "ok"], no_show: ["Didn’t come", "wn"], cancelled: ["Cancelled", ""] } as const;
/** `start` lets a visit that has begun read "Not marked" until someone says whether they came. */
export const StateTag = ({ status, start }: { status: Booking["status"]; start?: string }) => (
  <span className={`tag ${STATE[status][1]}`}>{status === "confirmed" && start && new Date(start) < new Date() ? "Not marked" : STATE[status][0]}</span>
);

function BookingSheet({ booking: b, onClose, onDone }: { booking: Booking; onClose: () => void; onDone: () => void }) {
  const { staff } = useCatalog();
  const t = useShopTime();
  const say = useSay();
  const block = isBlock(b);
  const day = t.ymd(b.start_ts);
  const [mode, setMode] = useState<"see" | "move" | "cancel">("see");
  const [slot, setSlot] = useState<Slot>({ date: day, time: t.hm(b.start_ts), staffId: b.staff_id ?? "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [missed, setMissed] = useState<{ followUp: FollowUp; sendAt: string } | null>(null);
  const live = b.status === "confirmed";
  const began = new Date(b.start_ts).getTime() <= Date.now();
  const over = new Date(b.end_ts).getTime() <= Date.now();
  const name = who(b);
  // Theirs has left, or isn't taking bookings: anyone free, then.
  const away = !!staff && !!b.staff_id && !staff.some((s) => s.id === b.staff_id);
  useEffect(() => {
    if (away) setSlot((s) => (s.staffId === b.staff_id ? { ...s, staffId: "" } : s));
  }, [away, b.staff_id]);

  async function run(fn: () => Promise<unknown>, done?: string) {
    setBusy(true);
    setErr(null);
    try {
      await fn();
      onDone();
      if (done !== undefined) {
        onClose();
        if (done) say(done);
      }
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(false);
  }
  const patch = (body: Record<string, unknown>) => api(`bookings/${b.id}`, { method: "PATCH", body: JSON.stringify(body) });

  if (missed)
    return (
      <Sheet
        title={`${name} didn’t come`}
        onClose={onClose}
        foot={
          <>
            <button type="button" className="btn o" disabled={busy} onClick={() => run(() => markBooking(b.id, "confirmed"), "Taken back. No message goes out.")}>
              Undo
            </button>
            <button type="button" className="btn" onClick={onClose}>
              OK
            </button>
          </>
        }
      >
        <p role="status">
          <FollowUpNote booking={b} {...missed} />
        </p>
        {err && <Oops>{err}</Oops>}
      </Sheet>
    );

  if (mode === "move") {
    const same = slot.date === day && slot.time === t.hm(b.start_ts);
    const given = slot.staffId && slot.staffId !== b.staff_id ? { staff_id: slot.staffId } : {};
    return (
      <Sheet
        title={`Move ${name}`}
        onClose={() => setMode("see")}
        foot={
          <>
            {err && <p className="msg wide">{err}</p>}
            <button type="button" className="btn o" onClick={() => setMode("see")}>
              Back
            </button>
            <button
              type="button"
              className="btn"
              disabled={busy || !slot.time || (same && !("staff_id" in given))}
              onClick={() =>
                run(
                  () => patch({ ...(same ? {} : { date: slot.date, time: slot.time, anyone: !slot.staffId }), ...given }),
                  same ? "Changed." : `Moved to ${t.when(slot.date)} at ${clock(minutes(slot.time))}.`,
                )
              }
            >
              {busy ? "Moving…" : "Save"}
            </button>
          </>
        }
      >
        {!block && <p className="m">Footfall doesn’t message them about the change right away, so let them know.</p>}
        <PickTime serviceId={b.service_id} staff={staff ?? []} slot={slot} onSlot={setSlot} moving={b.id} />
      </Sheet>
    );
  }

  if (mode === "cancel")
    return (
      <Sheet
        title={block ? "Free this time?" : `Cancel ${name}?`}
        onClose={() => setMode("see")}
        foot={
          <>
            <button type="button" className="btn o" onClick={() => setMode("see")}>
              Keep it
            </button>
            <button type="button" className="btn" disabled={busy} onClick={() => run(() => patch({ status: "cancelled" }), block ? "That time is free again." : `${name}’s booking is cancelled.`)}>
              {busy ? "One moment…" : block ? "Free it" : "Cancel booking"}
            </button>
          </>
        }
      >
        {block ? (
          <p className="m">Customers can book it again.</p>
        ) : (
          <p className="m">
            Footfall doesn’t tell them it’s cancelled, so let {name} know: <a href={`tel:+${b.customer_phone.replace(/\D/g, "")}`} className="lk">{phone(b.customer_phone)}</a>
          </p>
        )}
        {err && <Oops>{err}</Oops>}
      </Sheet>
    );

  return (
    <Sheet
      title={block ? "Blocked time" : name}
      onClose={onClose}
      foot={
        live ? (
          <>
            <button type="button" className="btn o" onClick={() => setMode("cancel")}>
              {block ? "Free this time" : "Cancel booking"}
            </button>
            <button type="button" className="btn" onClick={() => setMode("move")}>
              Move
            </button>
          </>
        ) : undefined
      }
    >
      <dl>
        <dt>When</dt>
        <dd>
          {longDay(day)}, {t.time(b.start_ts)} to {t.time(b.end_ts)}
        </dd>
        {!block && (
          <>
            <dt>For</dt>
            <dd>{b.service_name}</dd>
          </>
        )}
        <dt>With</dt>
        <dd>{b.staff_name ?? "Nobody yet"}</dd>
        {!block && (
          <>
            <dt>Price</dt>
            <dd>{money(b.price_minor)}</dd>
            <dt>Booked by</dt>
            <dd>{b.source === "owner" ? "You or your team" : "Footfall, on WhatsApp"}</dd>
            <dt>Phone</dt>
            <dd>{phone(b.customer_phone)}</dd>
          </>
        )}
      </dl>
      {!block && (
        <div className="cv rows" style={{ marginTop: 20 }}>
          <a href={`tel:+${b.customer_phone.replace(/\D/g, "")}`} className="lrow">
            <b className="grow">Call {name}</b>
            <Ic name="next" size={18} />
          </a>
          <Link href={`/dashboard/inbox?who=${b.customer_id}`} className="lrow" onClick={onClose}>
            <b className="grow">Open their chat</b>
            <Ic name="next" size={18} />
          </Link>
        </div>
      )}
      {!block && b.status !== "cancelled" && (began || !live) && (
        <div className="cv pad" style={{ marginTop: 12 }}>
          <div className="ph2" style={{ marginBottom: live ? 10 : 0 }}>
            <h2>{live ? (over ? "Did they come?" : "Are they here yet?") : b.status === "completed" ? "They came" : "They didn’t come"}</h2>
            {!live && (
              <button type="button" className="btn o s" disabled={busy} onClick={() => run(() => markBooking(b.id, "confirmed"), "Changed back.")}>
                Change
              </button>
            )}
          </div>
          {live && !over && (
            <p className="sm" style={{ margin: "-4px 0 12px" }}>
              “Didn’t come” frees the rest of their time and sends a “we missed you” message.
            </p>
          )}
          {live && <CameButtons b={b} busy={busy} early={!over} onCame={() => run(() => markBooking(b.id, "completed"), `${name} came.`)} onMissed={() => run(async () => setMissed({ followUp: await markBooking(b.id, "no_show"), sendAt: sendsAt() }))} />}
        </div>
      )}
      {b.status === "cancelled" && <p className="m" style={{ marginTop: 16 }}>This booking was cancelled.</p>}
      {err && <Oops>{err}</Oops>}
    </Sheet>
  );
}

/** `early`: their time isn't over, so a bare "No" could mean "not yet". */
export function CameButtons({ b, busy, early, onCame, onMissed }: { b: Booking; busy: boolean; early?: boolean; onCame: () => void; onMissed: () => void }) {
  return (
    <div className="ac">
      <button type="button" className="btn o s" disabled={busy} onClick={onMissed} aria-label={`${who(b)} didn’t come`}>
        {early ? "Didn’t come" : "No"}
      </button>
      <button type="button" className="btn s" disabled={busy} onClick={onCame} aria-label={`${who(b)} came`}>
        {early ? "They’re here" : "Yes"}
      </button>
    </div>
  );
}

export const Person = ({ b, sub }: { b: Booking; sub: React.ReactNode }) => (
  <>
    <Av name={who(b)} />
    <span className="grow">
      <b className="one">{who(b)}</b>
      <span className="sm">{sub}</span>
    </span>
  </>
);
