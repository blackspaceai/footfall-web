"use client";

/* Who takes bookings, and when the shop is open. Footfall only offers a time
   when somebody is free. */

import { useCallback, useEffect, useRef, useState } from "react";
import { Av, Hero, Ic, Loading, Sheet, Switch, Trouble, clock, useSay } from "@/app/bx/kit";
import { api } from "@/lib/api";
import { useBusiness } from "@/lib/business-context";
import { useBookings } from "../booking-sheets";
import { type Booking, type Staff, isBlock, minutes, some, useShopTime } from "../day";

type HoursRow = { weekday: number; opens_at: string; closes_at: string };
type Day = { open: boolean; opens_at: string; closes_at: string };
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

const toDays = (rows: HoursRow[]): Day[] =>
  DAYS.map((_, i) => {
    const r = rows.find((x) => x.weekday === i);
    return r ? { open: true, opens_at: r.opens_at, closes_at: r.closes_at } : { open: false, opens_at: "10:00", closes_at: "20:00" };
  });
const toRows = (days: Day[]): HoursRow[] => days.flatMap((d, weekday) => (d.open ? [{ weekday, opens_at: d.opens_at, closes_at: d.closes_at }] : []));
const wrong = (days: Day[]) => {
  const i = days.findIndex((d) => d.open && !(d.opens_at < d.closes_at));
  return i < 0 ? null : `${DAYS[i]}: the closing time has to be after the opening time.`;
};
const span = (d: { opens_at: string; closes_at: string }) => `${clock(minutes(d.opens_at))} to ${clock(minutes(d.closes_at))}`;

function DaysEditor({ days, onChange, closedWord }: { days: Day[]; onChange: (d: Day[]) => void; closedWord: string }) {
  const set = (i: number, p: Partial<Day>) => onChange(days.map((d, j) => (j === i ? { ...d, ...p } : d)));
  return (
    <>
      <div className="cv rows">
        {days.map((d, i) => (
          <div key={i} className="hday">
            <b>{DAYS[i]}</b>
            {d.open ? (
              <span className="row times">
                <input className="field" type="time" aria-label={`${DAYS[i]} from`} value={d.opens_at} onChange={(e) => e.target.value && set(i, { opens_at: e.target.value })} />
                <span className="m">to</span>
                <input className="field" type="time" aria-label={`${DAYS[i]} until`} value={d.closes_at} onChange={(e) => e.target.value && set(i, { closes_at: e.target.value })} />
              </span>
            ) : (
              <span className="m">{closedWord}</span>
            )}
            <Switch on={d.open} label={`${DAYS[i]} open`} onChange={(open) => set(i, { open })} />
          </div>
        ))}
      </div>
      <button type="button" className="lk" style={{ marginTop: 6 }} onClick={() => onChange(days.map(() => ({ ...days[0] })))}>
        Make every day like Monday
      </button>
    </>
  );
}

function HoursSheet({ rows, businessId, onClose, onDone }: { rows: HoursRow[]; businessId: string; onClose: () => void; onDone: () => void }) {
  const say = useSay();
  const [days, setDays] = useState(() => toDays(rows));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function save() {
    const bad = wrong(days);
    if (bad) return setErr(bad);
    setBusy(true);
    try {
      await api(`businesses/${businessId}/hours`, { method: "PUT", body: JSON.stringify(toRows(days)) });
      onDone();
      onClose();
      say("Saved. Footfall offers these times from now on.");
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <Sheet
      title="Opening hours"
      onClose={onClose}
      foot={
        <>
          {err && <p className="msg wide">{err}</p>}
          <button type="button" className="btn" disabled={busy} onClick={save}>
            {busy ? "Saving…" : "Save"}
          </button>
        </>
      }
    >
      <DaysEditor days={days} onChange={setDays} closedWord="Closed" />
    </Sheet>
  );
}

function PersonSheet({ row, shop, businessId, onClose, onDone }: { row: Staff | null; shop: HoursRow[]; businessId: string; onClose: () => void; onDone: () => void }) {
  const say = useSay();
  const [name, setName] = useState(row?.name ?? "");
  const [level, setLevel] = useState(row?.tier_label ?? "");
  const [extra, setExtra] = useState(row?.price_delta_minor ? String(row.price_delta_minor / 100) : "");
  const [on, setOn] = useState(row?.is_active ?? true);
  // null = follows the shop's hours.
  const [own, setOwn] = useState<Day[] | null>(null);
  const [had, setHad] = useState(false);
  // Added a moment ago, by a save that then failed on their hours.
  const added = useRef<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (!row) return;
    api<HoursRow[]>(`staff/${row.id}/hours`)
      .then((r) => {
        setHad(r.length > 0);
        if (r.length) setOwn(toDays(r));
      })
      .catch(() => setErr("We couldn’t load their hours. Close this and open it again before you change them."));
  }, [row]);

  async function save() {
    if (!name.trim()) return setErr("Add their name.");
    const bad = own && wrong(own);
    if (bad) return setErr(bad);
    if (own && !own.some((d) => d.open)) return setErr("Pick at least one day, or turn off “Takes bookings”.");
    setBusy(true);
    setErr(null);
    const body = { name: name.trim(), tier_label: level.trim() || null, price_delta_minor: Math.round((parseFloat(extra) || 0) * 100) };
    try {
      const known = row?.id ?? added.current;
      const saved = known
        ? await api<Staff>(`staff/${known}`, { method: "PATCH", body: JSON.stringify({ ...body, is_active: on }) })
        : await api<Staff>(`businesses/${businessId}/staff`, { method: "POST", body: JSON.stringify(body) });
      if (!known) {
        added.current = saved.id;
        onDone();
      }
      if (own || had) await api(`staff/${saved.id}/hours`, { method: "PUT", body: JSON.stringify(own ? toRows(own) : []) });
      onDone();
      onClose();
      say(row ? "Saved." : `${body.name} can be booked now.`);
    } catch (e) {
      setErr(!row && added.current ? "They’re added, but their hours didn’t save. Try again." : (e as Error).message);
      setBusy(false);
    }
  }

  return (
    <Sheet
      title={row ? row.name : "Add someone"}
      onClose={onClose}
      foot={
        <>
          {err && <p className="msg wide">{err}</p>}
          <button type="button" className="btn" disabled={busy} onClick={save}>
            {busy ? "Saving…" : row ? "Save" : "Add"}
          </button>
        </>
      }
    >
      <label className="lab" htmlFor="tm-name" style={{ marginTop: 6 }}>
        Name
      </label>
      <input id="tm-name" className="field" autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} />
      <div className="duo">
        <div>
          <label className="lab" htmlFor="tm-level">
            Level
          </label>
          <input id="tm-level" className="field" placeholder="Senior" autoComplete="off" value={level} onChange={(e) => setLevel(e.target.value)} />
        </div>
        <div>
          <label className="lab" htmlFor="tm-extra">
            Extra charge in ₹
          </label>
          <input id="tm-extra" className="field n" inputMode="decimal" placeholder="0" value={extra} onChange={(e) => setExtra(e.target.value.replace(/[^\d.]/g, ""))} />
        </div>
      </div>
      <p className="sm" style={{ marginTop: 8 }}>
        Both optional. The extra is added to every service they do.
      </p>
      {row && (
        <div className="cv rows" style={{ marginTop: 20 }}>
          <div>
            <span className="grow">
              <b>Takes bookings</b>
              <br />
              <span className="sm">{on ? "Customers can be booked with them." : "Nobody new is booked with them."}</span>
            </span>
            <Switch on={on} label="Takes bookings" onChange={setOn} />
          </div>
        </div>
      )}
      <span className="lab">Their hours</span>
      <div className="cv rows">
        <div>
          <span className="grow">
            <b>Same as the shop</b>
            <br />
            <span className="sm">{own ? "No. They work the hours below." : "They can be booked whenever you’re open."}</span>
          </span>
          <Switch on={!own} label="Same hours as the shop" onChange={(v) => setOwn(v ? null : toDays(shop))} />
        </div>
      </div>
      {own && (
        <div style={{ marginTop: 12 }}>
          <DaysEditor days={own} onChange={setOwn} closedWord="Off" />
        </div>
      )}
    </Sheet>
  );
}

export default function TeamPage() {
  const { business } = useBusiness();
  const { version } = useBookings();
  const t = useShopTime();
  const [staff, setStaff] = useState<Staff[] | null>(null);
  const [hours, setHours] = useState<HoursRow[] | null>(null);
  const [today, setToday] = useState<Booking[]>([]);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState<Staff | "new" | "hours" | null>(null);
  const can = business?.role !== "staff";
  const id = business?.id;
  const date = t.today();

  const load = useCallback(() => {
    if (!id) return;
    setFailed(false);
    Promise.all([api<Staff[]>(`businesses/${id}/staff`), api<HoursRow[]>(`businesses/${id}/hours`)])
      .then(([s, h]) => {
        setStaff(s);
        setHours(h);
      })
      .catch(() => setFailed(true));
    api<Booking[]>(`businesses/${id}/bookings?on=${date}`).then(setToday).catch(() => {});
  }, [id, date]);
  useEffect(load, [load, version]);

  const booked = (sid: string) => today.filter((b) => b.staff_id === sid && b.status !== "cancelled" && !isBlock(b)).length;
  const line = (s: Staff) => [s.tier_label, s.price_delta_minor ? `₹${(s.price_delta_minor / 100).toLocaleString("en-IN")} extra` : "", s.is_active ? `${booked(s.id) || "Nobody"} booked today` : ""].filter(Boolean).join(", ");

  return (
    <>
      <Hero title="Team and hours" sub="Footfall only offers a time when someone is free." />
      {failed && !staff ? (
        <Trouble text="We couldn’t load this page. Check your internet and try again." onRetry={load} />
      ) : !staff || !hours ? (
        <Loading rows={5} />
      ) : (
        <div className="two2">
          <div>
            <div className="cv rows">
              {staff.length === 0 && (
                <div>
                  <span className="grow">
                    <b>Just you?</b>
                    <br />
                    <span className="sm">That’s fine. Everything goes in one calendar. Add people to give each their own.</span>
                  </span>
                </div>
              )}
              {staff.map((s) => {
                const inner = (
                  <>
                    <Av name={s.name} />
                    <span className={`grow ${s.is_active ? "" : "m"}`}>
                      <b className="one">{s.name}</b>
                      <span className="sm">{line(s) || "Not taking bookings"}</span>
                    </span>
                    {!s.is_active && <span className="tag">Off</span>}
                    {can && <Ic name="next" size={18} />}
                  </>
                );
                return can ? (
                  <button key={s.id} type="button" onClick={() => setOpen(s)}>
                    {inner}
                  </button>
                ) : (
                  <div key={s.id}>{inner}</div>
                );
              })}
            </div>
            {can && (
              <button type="button" className="btn o wide" style={{ marginTop: 12 }} onClick={() => setOpen("new")}>
                {staff.length ? "Add someone" : "Add a team member"}
              </button>
            )}
          </div>
          <div>
            <div className="cv rows">
              {toDays(hours).map((d, i) => (
                <div key={i} style={{ minHeight: 52 }}>
                  <b className="grow">{DAYS[i]}</b>
                  <span className={d.open ? "n" : "m"}>{d.open ? span(d) : "Closed"}</span>
                </div>
              ))}
            </div>
            {can && (
              <button type="button" className="btn o wide" style={{ marginTop: 12 }} onClick={() => setOpen("hours")}>
                Change opening hours
              </button>
            )}
          </div>
        </div>
      )}
      {open === "hours" && id && hours && <HoursSheet rows={hours} businessId={id} onClose={() => setOpen(null)} onDone={load} />}
      {open && open !== "hours" && id && <PersonSheet row={open === "new" ? null : open} shop={hours ?? []} businessId={id} onClose={() => setOpen(null)} onDone={load} />}
    </>
  );
}
