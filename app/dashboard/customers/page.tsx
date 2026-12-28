"use client";

/* Everyone who has booked or written, and what they've had done. */

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Av, Hero, Ic, Loading, Sheet, Trouble } from "@/app/bx/kit";
import { api } from "@/lib/api";
import { useBusiness } from "@/lib/business-context";
import { StateTag, useBookings } from "../booking-sheets";
import { type Booking, money, phone, shortDay, some, useShopTime } from "../day";

type Customer = {
  id: string;
  name: string | null;
  phone: string;
  bookings: number;
  revenue_minor: number;
  no_shows: number;
  last_visit: string | null;
  next_booking: string | null;
  conversation_id: string | null;
};
type Detail = Customer & {
  notes: string | null;
  since: string;
  cancelled: number;
  history: { id: string; service_name: string; staff_name: string | null; start_ts: string; status: Booking["status"]; price_minor: number }[];
};

const SHOWN = 60;
const at = (ts: string | null, none: number) => (ts ? new Date(ts).getTime() : none);
const nameOf = (c: { name: string | null; phone: string }) => c.name ?? phone(c.phone);

function CustomerSheet({ who, onClose }: { who: Customer; onClose: () => void }) {
  const t = useShopTime();
  const { openNew } = useBookings();
  const [d, setD] = useState<Detail | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    api<Detail>(`customers/${who.id}`).then(setD).catch(() => setErr(true));
  }, [who.id]);
  const tel = who.phone.replace(/\D/g, "");
  return (
    <Sheet
      title={nameOf(who)}
      onClose={onClose}
      foot={
        <>
          <a className="btn o" href={`tel:+${tel}`}>
            Call
          </a>
          <button
            type="button"
            className="btn"
            onClick={() => {
              onClose();
              openNew({ name: who.name ?? "", phone: tel.length === 12 && tel.startsWith("91") ? tel.slice(2) : tel });
            }}
          >
            New booking
          </button>
        </>
      }
    >
      <dl>
        <dt>Phone</dt>
        <dd>{phone(who.phone)}</dd>
        <dt>Bookings</dt>
        <dd>{who.bookings === 0 ? "None yet" : `${who.bookings}, worth ₹${(who.revenue_minor / 100).toLocaleString("en-IN")}`}</dd>
        {who.no_shows > 0 && (
          <>
            <dt>Missed</dt>
            <dd>{who.no_shows}</dd>
          </>
        )}
        {d && (
          <>
            <dt>Since</dt>
            <dd>{new Date(d.since).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: t.tz })}</dd>
          </>
        )}
        {d?.notes && (
          <>
            <dt>Notes</dt>
            <dd>{d.notes}</dd>
          </>
        )}
      </dl>
      {who.conversation_id && (
        <div className="cv rows" style={{ marginTop: 20 }}>
          <Link className="lrow" href={`/dashboard/inbox?c=${who.conversation_id}`} onClick={onClose}>
            <b className="grow">Open their chat</b>
            <Ic name="next" size={18} />
          </Link>
        </div>
      )}
      <span className="lab">Bookings</span>
      {err ? (
        <p className="m">We couldn’t load their bookings.</p>
      ) : !d ? (
        <Loading rows={3} />
      ) : d.history.length === 0 ? (
        <p className="m">Nothing booked yet.</p>
      ) : (
        <div className="cv rows">
          {d.history.map((h) => (
            <div key={h.id}>
              <span className="grow">
                <b>{h.service_name}</b>
                <br />
                <span className="sm">
                  {shortDay(t.ymd(h.start_ts))}, {t.time(h.start_ts)}
                  {h.staff_name ? `, ${h.staff_name}` : ""}
                </span>
              </span>
              <span className="m n">{money(h.price_minor)}</span>
              <StateTag status={h.status} start={h.start_ts} />
            </div>
          ))}
        </div>
      )}
    </Sheet>
  );
}

export default function CustomersPage() {
  const { business } = useBusiness();
  const { version } = useBookings();
  const t = useShopTime();
  const [rows, setRows] = useState<Customer[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [find, setFind] = useState("");
  const [open, setOpen] = useState<Customer | null>(null);
  const [limit, setLimit] = useState(SHOWN);
  const id = business?.id;

  const load = useCallback(() => {
    if (!id) return;
    setFailed(false);
    api<Customer[]>(`businesses/${id}/customers`).then(setRows).catch(() => setFailed(true));
  }, [id]);
  useEffect(load, [load, version]);

  const s = find.trim().toLowerCase();
  const digits = s.replace(/\D/g, "");
  const shown = (rows ?? [])
    .filter((c) => !s || (c.name ?? "").toLowerCase().includes(s) || (digits.length > 2 && c.phone.includes(digits)))
    // Coming soonest first, then whoever came last.
    .sort((a, b) => at(a.next_booking, Infinity) - at(b.next_booking, Infinity) || at(b.last_visit, 0) - at(a.last_visit, 0) || 0);
  const line = (c: Customer) => {
    if (c.next_booking) return `Next: ${t.when(t.ymd(c.next_booking))}, ${t.time(c.next_booking)}`;
    if (c.last_visit) return `Last visit ${t.when(t.ymd(c.last_visit))}`;
    return "Nothing booked";
  };

  return (
    <>
      <Hero
        title={rows?.length ? some(rows.length, "customer") : "Customers"}
        sub="Everyone who has booked with you or written on WhatsApp."
        actions={rows && rows.length > 8 ? <input className="field" type="search" placeholder="Name or number" aria-label="Find a customer" value={find} onChange={(e) => setFind(e.target.value)} /> : undefined}
      />
      {failed && !rows ? (
        <Trouble text="We couldn’t load your customers. Check your internet and try again." onRetry={load} />
      ) : !rows ? (
        <Loading rows={6} />
      ) : (
        <div className="cv rows">
          {rows.length === 0 && <div className="m">Nobody yet. Customers appear here when they write to you, or when you add a booking.</div>}
          {rows.length > 0 && shown.length === 0 && <div className="m">Nobody by that name or number.</div>}
          {shown.slice(0, limit).map((c) => (
            <button key={c.id} type="button" className="bk cu" onClick={() => setOpen(c)}>
              <Av name={nameOf(c)} />
              <span>
                <b className="one">{nameOf(c)}</b>
                <span className="sm one c2">{line(c)}</span>
              </span>
              <span className="c m">{line(c)}</span>
              <span className="c m n">{c.bookings ? some(c.bookings, "booking") : ""}</span>
              <span>{c.no_shows > 0 ? <span className="tag wn">Missed {c.no_shows === 1 ? "one" : c.no_shows}</span> : <Ic name="next" size={18} />}</span>
            </button>
          ))}
          {shown.length > limit && (
            <button type="button" onClick={() => setLimit((n) => n + SHOWN)}>
              <b className="grow">Show {Math.min(SHOWN, shown.length - limit)} more</b>
            </button>
          )}
        </div>
      )}
      {open && <CustomerSheet who={open} onClose={() => setOpen(null)} />}
    </>
  );
}
