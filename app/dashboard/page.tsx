"use client";

/* Today: who is still to come, and what needs a person. Shared by both
   products: someone with Orbit sees its posts here too. */

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { By, CaughtUp, DayLine, Giant, Hero, Ic, Loading, Need, Trouble, clock, dayWords, useSay, Oops } from "@/app/bx/kit";
import { useAlerts } from "@/lib/alerts";
import { api, notSent, type Me } from "@/lib/api";
import { useBusiness } from "@/lib/business-context";
import { type FootfallNeed, type Orbit, type OrbitNeed, orbitPage, useSummary } from "@/lib/summary";
import { useBookings } from "./booking-sheets";
import { BLOCKED, type Booking, type Service, type Staff, isBlock, some, useShopTime } from "./day";
import { WhoCame } from "./who-came";

/** A customer waiting for a person: answer right here. */
function ChatNeed({ need, onDone }: { need: FootfallNeed; onDone: () => void }) {
  const say = useSay();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function send(e: React.FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body) return;
    setBusy(true);
    setErr(null);
    setText("");
    try {
      await api(`conversations/${need.id}/reply`, { method: "POST", body: JSON.stringify({ body }) });
      say("Sent. You’re in this chat now, so Footfall waits for you.");
      onDone();
    } catch (e) {
      setErr(notSent(e));
      setText((next) => (next.trim() ? `${body} ${next}` : body));
    }
    setBusy(false);
  }
  return (
    <article className="cv pad need">
      <By of="footfall" />
      <h3>{need.title}</h3>
      {need.text && <p className="sm quote">“{need.text}”</p>}
      <form onSubmit={send}>
        <input className="field grow" placeholder="Your answer" aria-label="Your answer" autoComplete="off" value={text} onChange={(e) => setText(e.target.value)} />
        <button className="btn" disabled={busy || !text.trim()}>
          Send
        </button>
      </form>
      {err && <Oops>{err}</Oops>}
      <Link href={`/dashboard/inbox?c=${need.id}`} className="lk">
        Open the chat
      </Link>
    </article>
  );
}

function FootfallCard({ need, onDone }: { need: FootfallNeed; onDone: () => void }) {
  if (need.id === "more-chats")
    return (
      <Need of="footfall" title={need.title}>
        <Link href="/dashboard/inbox?show=you" className="btn">
          See them
        </Link>
      </Need>
    );
  if (need.kind === "chat") return <ChatNeed need={need} onDone={onDone} />;
  return (
    <Need of="footfall" title={need.title} text={need.text}>
      <Link href="/dashboard/settings#whatsapp" className="btn">
        Connect WhatsApp
      </Link>
    </Need>
  );
}

function OrbitCard({ need, orbit }: { need: OrbitNeed; orbit: Orbit }) {
  const go = need.kind === "post" ? "Look at it" : need.kind === "comment" ? "Answer" : "Connect";
  // A post it got ready opens on that post; the rest wait at the top of Posts.
  const ready = need.id.match(/^prepared:(.+)$/)?.[1];
  const href = orbitPage(orbit, need.kind === "comment" ? "/engage" : need.kind === "connect" ? "/channels" : ready ? `/create?prepared=${ready}` : "/create");
  if (need.image)
    return (
      <article className="cv need nyp" style={{ display: "grid" }}>
        <a className="pw" href={href} aria-label={need.title}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={need.image} alt="" className="shot" />
        </a>
        <div>
          <By of="orbit" />
          <h3>{need.title}</h3>
          <p className="sm">{need.text}</p>
          <div className="ac">
            <a className="btn" href={href}>
              {go}
            </a>
          </div>
        </div>
      </article>
    );
  return (
    <Need of="orbit" title={need.title} text={need.text}>
      <a className="btn" href={href}>
        {go}
      </a>
    </Need>
  );
}

type Step = { label: string; href: string };

/** What's left to set up. Gone once it's done. */
function useSteps(version: number): Step[] | null {
  const { business } = useBusiness();
  const { push } = useAlerts();
  const { summary } = useSummary();
  const [has, setHas] = useState<{ services: boolean; staff: boolean; google: boolean } | null>(null);
  const id = business?.id;
  useEffect(() => {
    if (!id) return;
    Promise.all([api<Service[]>(`businesses/${id}/services`), api<Staff[]>(`businesses/${id}/staff`), api<Me>("me")])
      .then(([services, staff, me]) => setHas({ services: services.some((s) => s.name !== BLOCKED), staff: staff.length > 0, google: me.places_available }))
      .catch(() => {});
  }, [id, version]);
  if (!business || !has || !summary || business.role !== "owner") return null;
  return [
    !has.services && { label: "Add your services and prices", href: "/dashboard/services" },
    !has.staff && { label: "Add your team, if you have one", href: "/dashboard/team" },
    has.google && !business.google_place_id && { label: "Link your Google listing", href: "/dashboard/business" },
    push === "off" && { label: "Turn on notifications", href: "/dashboard/settings#alerts" },
  ].filter(Boolean) as Step[];
}

export default function TodayPage() {
  const { business } = useBusiness();
  const { alerts } = useAlerts();
  const { openNew, openBooking, version, changed } = useBookings();
  const { summary, failed, orbit, reload } = useSummary();
  const t = useShopTime();
  const [today, setToday] = useState<Booking[] | null>(null);
  const steps = useSteps(version);
  const id = business?.id;
  const date = t.today();

  const load = useCallback(() => {
    if (id) api<Booking[]>(`businesses/${id}/bookings?on=${date}`).then(setToday).catch(() => {});
  }, [id, date]);
  // The summary refreshes on its own; keep the bookings behind it in step.
  useEffect(load, [load, version, summary]);

  if (!business) return null;
  if (!summary)
    return failed ? (
      <div style={{ paddingTop: 24 }}>
        <Trouble text="We couldn’t load your day. Check your internet and try again." onRetry={reload} />
      </div>
    ) : (
      <div className="sec" style={{ paddingTop: 200 }}>
        <Loading rows={3} />
      </div>
    );

  const { day } = summary;
  const closed = day.opens === null || day.closes === null;
  const nothing = !day.bookings.some((b) => !b.gone);
  const w = dayWords(day.bookings, day.now);
  const title: [string, string] = closed && nothing ? ["You’re closed", "today."] : w.title;
  const sub = closed && nothing ? "Footfall offers customers another day." : w.sub;
  const worth = (today ?? []).filter((b) => !isBlock(b) && (b.status === "confirmed" || b.status === "completed")).reduce((s, b) => s + b.price_minor, 0);

  // "Did they come?" is its own card, with the names in it.
  const needs = summary.needs.filter((n) => n.kind !== "alert");
  const asks = summary.needs.some((n) => n.kind === "alert");
  const posts = orbit.active ? (orbit.needs ?? []).slice(0, 3) : [];
  const done = alerts.filter((a) => t.ymd(a.created_at) === date && a.kind !== "who_came").slice(0, 5);
  const free = needs.length + posts.length === 0 && !asks;

  return (
    <>
      {!business.photo && <Giant>{w.next ? clock(w.next.at).slice(0, -3) : ""}</Giant>}
      <Hero
        big
        title={
          <>
            {title[0]}
            <br />
            {title[1]}
          </>
        }
        sub={sub}
        actions={
          <>
            <button type="button" className="btn" onClick={() => openNew()}>
              New booking
            </button>
            <Link href="/dashboard/bookings" className="btn o">
              See all bookings
            </Link>
          </>
        }
      />
      {!(closed && nothing) && (
        <DayLine
          bookings={day.bookings}
          now={day.now}
          opens={day.opens ?? 9 * 60}
          closes={day.closes ?? 21 * 60}
          right={worth > 0 ? <span className="m n">₹{(worth / 100).toLocaleString("en-IN")} booked</span> : undefined}
          onOpen={(bid) => {
            const b = today?.find((x) => x.id === bid);
            if (b) openBooking(b);
          }}
        />
      )}
      <section className="pn cards">
        {needs.map((n) => (
          <FootfallCard key={n.id} need={n} onDone={changed} />
        ))}
        {posts.map((n) => (
          <OrbitCard key={n.id} need={n} orbit={orbit} />
        ))}
        <WhoCame />
        {free && <CaughtUp />}
        {steps && steps.length > 0 && (
          <div className="cv rows">
            <div style={{ minHeight: 52 }}>
              <h2 className="grow">Finish setting up</h2>
              <span className="sm">{some(steps.length, "thing")} left</span>
            </div>
            {steps.map((s) => (
              <Link key={s.href} href={s.href} className="lrow">
                <b className="grow">{s.label}</b>
                <Ic name="next" size={18} />
              </Link>
            ))}
          </div>
        )}
        <div className="cv pad">
          <h2 style={{ marginBottom: 8 }}>Today so far</h2>
          {done.length === 0 ? (
            <p className="m">Bookings Footfall takes, moves and cancels show up here.</p>
          ) : (
            done.map((a) => (
              <div key={a.id} className="li">
                <span className="ok-t">
                  <Ic name="tick" size={16} weight={2.2} />
                </span>
                <span className="grow">
                  {a.title}
                  {a.detail && <span className="m">: {a.detail}</span>}
                </span>
                <time>{t.time(a.created_at)}</time>
              </div>
            ))
          )}
        </div>
      </section>
    </>
  );
}
