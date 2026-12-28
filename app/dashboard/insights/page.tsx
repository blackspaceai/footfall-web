"use client";

/* How it's going: what the bookings were worth, what sells, who does it, and
   when it's busy. Only days that have happened. */

import { useCallback, useEffect, useRef, useState } from "react";
import { Hero, Loading, Seg, Sheet, Trouble } from "@/app/bx/kit";
import { api } from "@/lib/api";
import { useBusiness } from "@/lib/business-context";
import { addDays, longDay, some, useShopTime } from "../day";

type Item = { name: string; count: number; revenue: number };
type Data = {
  days: number;
  totals: { bookings: number; revenue_minor: number; no_shows: number; cancelled: number; unanswered: number; no_show_rate: number };
  daily: { date: string; bookings: number; revenue: number }[];
  by_service: Item[];
  by_staff: Item[];
  busiest_hours: { hour: number; count: number }[];
};
type Col = { key: string; label: string; full: string; value: number; note: string };
type Range = "7" | "30" | "90";

const rupees = (minor: number) => `₹${Math.round(minor / 100).toLocaleString("en-IN")}`;
/** 1,20,000 is "1.2L": axis labels have to stay short. */
const brief = (n: number) => (n >= 100_000 ? `${+(n / 100_000).toFixed(1)}L` : n >= 10_000 ? `${+(n / 1000).toFixed(1)}K` : n.toLocaleString("en-IN"));
const hour = (h: number) => `${h % 12 || 12} ${h < 12 ? "am" : "pm"}`;
const dm = (ymd: string) => new Date(`${ymd}T12:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });

/** The next round number up, so the top line of the chart reads cleanly. */
function roundUp(n: number, whole = false) {
  if (n <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(n));
  const s = [1, 2, 3, 4, 5, 6, 8, 10].map((k) => k * p).find((v) => v >= n)!;
  // Half of it is on the axis too, and there's no such thing as 1.5 bookings.
  return whole ? Math.max(2, Math.ceil(s / 2) * 2) : s;
}

function Columns({ cols, axis, whole, label }: { cols: Col[]; axis: (n: number) => string; whole?: boolean; label: string }) {
  const [at, setAt] = useState<number | null>(null);
  const top = roundUp(Math.max(0, ...cols.map((c) => c.value)), whole);
  // A label under every column if they fit, else every second, fifth…
  const every = cols.length <= 8 ? 1 : cols.length <= 16 ? 3 : 7;
  const c = at === null ? null : cols[at];
  return (
    <div className="fig" role="group" aria-label={label} onPointerLeave={() => setAt(null)}>
      <div className="ay" aria-hidden="true">
        {[top, top / 2, 0].map((v) => (
          <span key={v}>{axis(v)}</span>
        ))}
      </div>
      <div className="pl">
        {cols.map((x, i) => (
          <button key={x.key} type="button" className={i === at ? "on" : ""} aria-label={`${x.full}: ${x.note}`} onPointerEnter={() => setAt(i)} onFocus={() => setAt(i)} onBlur={() => setAt(null)} onClick={() => setAt(i)}>
            <i style={{ height: `${(x.value / top) * 100}%` }} />
            {i % every === 0 && <span className={i === 0 ? "f" : `${(i / every) % 2 && every > 1 ? "odd" : ""} ${i > cols.length - 3 && every > 1 ? "l" : ""}`}>{x.label}</span>}
          </button>
        ))}
        {c && at !== null && (
          <div className="tipx" style={{ left: `${((at + 0.5) / cols.length) * 100}%`, transform: `translateX(${at < cols.length * 0.25 ? -12 : at > cols.length * 0.75 ? -88 : -50}%)` }}>
            <b>{c.note}</b>
            <span className="sm">{c.full}</span>
          </div>
        )}
      </div>
    </div>
  );
}

function Bars({ items }: { items: Item[] }) {
  const max = Math.max(1, ...items.map((i) => i.revenue));
  return (
    <div className="hb">
      {items.map((i) => (
        <div key={i.name}>
          <b className="one">{i.name === "Unassigned" ? "Nobody in particular" : i.name}</b>
          <span className="sm n">{some(i.count, "booking")}</span>
          <div>
            <i style={{ width: `${Math.max(0.5, (i.revenue / max) * 100)}%` }} />
            <span className="n">{i.revenue ? rupees(i.revenue) : "Free"}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function ResultsPage() {
  const { business } = useBusiness();
  const { today } = useShopTime();
  const [range, setRange] = useState<Range>("30");
  const [data, setData] = useState<Data | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [list, setList] = useState(false);
  const ask = useRef(0);
  const id = business?.id;
  const can = business?.role !== "staff";

  const load = useCallback(() => {
    if (!id || !can) return;
    const mine = ++ask.current;
    setBusy(true);
    setFailed(false);
    api<Data>(`businesses/${id}/insights?days=${range}`)
      .then((d) => mine === ask.current && setData(d))
      .catch(() => mine === ask.current && setFailed(true))
      .finally(() => mine === ask.current && setBusy(false));
  }, [id, can, range]);
  useEffect(load, [load]);

  const head = (
    <Hero
      title={data?.totals.bookings ? `${rupees(data.totals.revenue_minor)} booked` : "Results"}
      sub={data?.totals.bookings ? `From ${some(data.totals.bookings, "booking")} in the last ${data.days} days.` : "What your bookings are worth, and when you’re busy."}
      actions={
        <Seg
          label="How far back"
          value={range}
          options={[
            ["7", "7 days"],
            ["30", "30 days"],
            ["90", "90 days"],
          ]}
          onChange={setRange}
        />
      }
    />
  );
  if (!can)
    return (
      <>
        <Hero title="Results" />
        <div className="cv pad m">Only the owner and managers can see this.</div>
      </>
    );
  if (!data)
    return (
      <>
        {head}
        {failed ? <Trouble text="We couldn’t load your results. Check your internet and try again." onRetry={load} /> : <Loading rows={5} />}
      </>
    );

  const t = data.totals;
  const by = Object.fromEntries(data.daily.map((d) => [d.date, d]));
  const days = Array.from({ length: data.days }, (_, i) => addDays(today(), i - data.days + 1)).map((d) => by[d] ?? { date: d, bookings: 0, revenue: 0 });
  // Ninety columns can't be read on a phone: weeks instead, counted back from today.
  const weekly = data.days > 31;
  const cols: Col[] = weekly
    ? Array.from({ length: Math.ceil(days.length / 7) }, (_, w) => {
        const end = days.length - (Math.ceil(days.length / 7) - 1 - w) * 7;
        const part = days.slice(Math.max(0, end - 7), end);
        const revenue = part.reduce((s, d) => s + d.revenue, 0);
        const n = part.reduce((s, d) => s + d.bookings, 0);
        return { key: part[0].date, label: dm(part[0].date), full: `${dm(part[0].date)} to ${dm(part[part.length - 1].date)}`, value: revenue / 100, note: `${rupees(revenue)} from ${some(n, "booking")}` };
      })
    : days.map((d) => ({ key: d.date, label: dm(d.date), full: longDay(d.date), value: d.revenue / 100, note: `${rupees(d.revenue)} from ${some(d.bookings, "booking")}` }));
  const hrs = data.busiest_hours;
  const from = Math.min(9, ...hrs.map((h) => h.hour));
  const to = Math.max(20, ...hrs.map((h) => h.hour));
  const hours: Col[] = Array.from({ length: to - from + 1 }, (_, i) => from + i).map((h) => {
    const n = hrs.find((x) => x.hour === h)?.count ?? 0;
    return { key: String(h), label: hour(h), full: `${hour(h)} to ${hour((h + 1) % 24)}`, value: n, note: some(n, "booking") };
  });
  const empty = t.bookings + t.no_shows + t.cancelled === 0;

  return (
    <>
      {head}
      {failed && <Trouble text="We couldn’t load these days. Showing what we had before." onRetry={load} />}
      {empty ? (
        <div className="cv pad">
          <h2>No bookings in the last {data.days} days</h2>
          <p className="m" style={{ marginTop: 6 }}>Once people have come in, you’ll see what sells and when you’re busy.</p>
        </div>
      ) : (
        <div style={{ opacity: busy ? 0.5 : 1, transition: "opacity .2s" }}>
          <div className="cv nums">
            <div>
              <span className="m">Average booking</span>
              <b className="n">{t.bookings ? rupees(t.revenue_minor / t.bookings) : "None"}</b>
              <span className="sm">{some(t.bookings, "booking")}</span>
            </div>
            <div>
              <span className="m">Didn’t come</span>
              <b className="n">{t.no_shows}</b>
              <span className="sm">{t.no_shows ? `${t.no_show_rate} in every 100` : "Nobody missed theirs"}</span>
            </div>
            <div>
              <span className="m">Cancelled</span>
              <b className="n">{t.cancelled}</b>
              <span className="sm">Before they were due</span>
            </div>
            <div>
              <span className="m">Not marked</span>
              <b className="n">{t.unanswered}</b>
              <span className="sm">{t.unanswered ? "Tell Footfall if they came" : "You’ve marked everyone"}</span>
            </div>
          </div>
          <section className="cv pad sec">
            <div className="ph2">
              <h2>What bookings were worth, by {weekly ? "week" : "day"}</h2>
              <button type="button" className="lk" onClick={() => setList(true)}>
                See the numbers
              </button>
            </div>
            <Columns cols={cols} axis={(n) => (n ? `₹${brief(n)}` : "0")} label={`Worth of bookings by ${weekly ? "week" : "day"}`} />
          </section>
          <div className="two2 sec">
            <section className="cv pad">
              <div className="ph2">
                <h2>What sells</h2>
              </div>
              {data.by_service.length ? <Bars items={data.by_service} /> : <p className="m">Nothing yet.</p>}
            </section>
            <section className="cv pad">
              <div className="ph2">
                <h2>By person</h2>
              </div>
              {data.by_staff.length ? <Bars items={data.by_staff} /> : <p className="m">Nothing yet.</p>}
            </section>
          </div>
          <section className="cv pad sec">
            <div className="ph2">
              <h2>When bookings start</h2>
            </div>
            <Columns cols={hours} axis={(n) => String(n)} whole label="Bookings by hour of the day" />
          </section>
        </div>
      )}
      {list && (
        <Sheet title={`Last ${data.days} days`} onClose={() => setList(false)}>
          <div className="cv rows slimr">
            {[...days].reverse().map((d) => (
              <div key={d.date}>
                <span className="grow">{longDay(d.date)}</span>
                <span className="m n">{d.bookings || "None"}</span>
                <b className="n" style={{ width: 92, textAlign: "right" }}>
                  {d.bookings ? rupees(d.revenue) : ""}
                </b>
              </div>
            ))}
          </div>
        </Sheet>
      )}
    </>
  );
}
