"use client";

/* Setting up Footfall: prove the phone if codes are on, find the shop, prices,
   hours, done. A shop already on Footfall is never made twice: the person asks
   its owner to let them in, or tells us it's theirs. */

import { useCallback, useEffect, useState } from "react";
import { Ic, Mark, Split, Trouble, clock, Oops } from "@/app/bx/kit";
import { type DayHours, type Day, DaysEditor, type OtherShop, SHOP_KINDS, kindWords, toDays, toRows, wrongHours } from "@/app/bx/shop";
import { api, ApiError, createBusiness, type Business, type Me } from "@/lib/api";
import { useBusiness } from "@/lib/business-context";
import { orbitShops, sameShop } from "@/lib/shop";
import { oldLoginConfigured, oldLoginToken } from "@/lib/supabase/client";
import { minutes as toMinutes, phone as fmt } from "./day";
import { FindListing, type Listing, useSearchId } from "./google-listing";
import { Talk } from "./talk";
import { clearThen } from "./then-orbit";

type Match = { business_id: string; name: string };
type Claim = { id: string; business_name: string | null; kind: string; status: string };
type Line = { name: string; minutes: string; price: string };

/* Names and lengths to start from. Never a price: that's theirs to say. */
const USUAL: Record<string, [string, number][]> = {
  clinic: [
    ["Consultation", 15],
    ["Cleaning", 45],
    ["Check-up", 30],
  ],
  salon: [
    ["Haircut", 45],
    ["Hair colour", 120],
    ["Facial", 60],
  ],
  gym: [
    ["Trial session", 60],
    ["Personal training", 60],
    ["Group class", 60],
  ],
  cafe: [["Table booking", 90]],
  shop: [["Visit to the shop", 30]],
  property: [["Site visit", 60]],
  services: [
    ["Consultation", 30],
    ["Home visit", 60],
  ],
  other: [
    ["Consultation", 30],
    ["Appointment", 60],
  ],
};
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const LENGTHS = [15, 20, 30, 45, 60, 75, 90, 120, 180, 240];
const words = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong. Try again.");

/* ---------- phone ---------- */

function PhoneStep({ me, onDone }: { me: Me; onDone: () => void }) {
  const [tel, setTel] = useState(me.phone ?? "");
  const [sent, setSent] = useState<{ phone: string; channel: string; dev_code?: string } | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setErr(null);
    try {
      await fn();
    } catch (e) {
      setErr(words(e));
    }
    setBusy(false);
  }
  const send = () =>
    run(async () => {
      setSent(await api("phone/start", { method: "POST", body: JSON.stringify({ phone: tel }) }));
      setCode("");
    });
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!sent) return void send();
        run(async () => {
          await api("phone/verify", { method: "POST", body: JSON.stringify({ phone: sent.phone, code }) });
          onDone();
        });
      }}
    >
      <h1>Your mobile number</h1>
      <p className="lead">{sent ? `Type the 6 digits we sent to ${fmt(sent.phone)}${sent.channel === "whatsapp" ? " on WhatsApp" : sent.channel === "sms" ? " by SMS" : ""}.` : "Booking alerts go here. It also stops anyone else signing up as your shop."}</p>
      {sent ? (
        <input key="code" className="field code n" inputMode="numeric" autoComplete="one-time-code" maxLength={6} aria-label="6-digit code" autoFocus value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} />
      ) : (
        <input key="tel" className="field" type="tel" autoComplete="tel" placeholder="98765 43210" aria-label="Mobile number" autoFocus value={tel} onChange={(e) => setTel(e.target.value)} />
      )}
      {sent?.dev_code && <p className="msg">Test mode. Your code is {sent.dev_code}</p>}
      {err && <Oops>{err}</Oops>}
      <button className="btn wide" style={{ marginTop: 14 }} disabled={busy || (sent ? code.length !== 6 : tel.replace(/\D/g, "").length < 10)}>
        {busy ? "One moment…" : sent ? "Continue" : "Send me a code"}
      </button>
      {sent && (
        <div className="row" style={{ marginTop: 6, gap: 20 }}>
          <button type="button" className="lk" disabled={busy} onClick={send}>
            Send it again
          </button>
          <button type="button" className="lk" onClick={() => setSent(null)}>
            Change number
          </button>
        </div>
      )}
    </form>
  );
}

/* ---------- a shop that's already here ---------- */

function AlreadyHere({ id, name, onSent }: { id: string; name: string; onSent: (kind: "join" | "dispute") => void }) {
  const [mine, setMine] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function send(kind: "join" | "dispute") {
    setBusy(true);
    setErr(null);
    try {
      await api("claim-requests", { method: "POST", body: JSON.stringify({ business_id: id, kind, message: note.trim() || undefined }) });
      onSent(kind);
    } catch (e) {
      setErr(words(e));
      setBusy(false);
    }
  }
  return (
    <div className="cv pad">
      <h2>{name} is already on Footfall</h2>
      {mine ? (
        <>
          <p className="m" style={{ margin: "6px 0 12px" }}>
            We’ll check who runs it and call you. Tell us anything that helps, like the number customers call.
          </p>
          <textarea className="field" rows={3} aria-label="What should we know?" value={note} onChange={(e) => setNote(e.target.value)} />
        </>
      ) : (
        <p className="m" style={{ marginTop: 6 }}>
          If you work there, ask the owner to let you in.
        </p>
      )}
      <div className="ac" style={{ marginTop: 14 }}>
        <button type="button" className="btn s" disabled={busy} onClick={() => send(mine ? "dispute" : "join")}>
          {mine ? "Send" : "Ask the owner"}
        </button>
        <button type="button" className="btn o s" disabled={busy} onClick={() => setMine(!mine)}>
          {mine ? "Back" : "It’s my shop"}
        </button>
      </div>
      {err && <Oops>{err}</Oops>}
    </div>
  );
}

/* ---------- find the shop ---------- */

function FindStep({ me, orbit, onNamed, onMade, onSent }: { me: Me; orbit: OtherShop[]; onNamed: (name: string) => void; onMade: (b: Business, from: OtherShop | null) => void; onSent: (kind: "join" | "dispute") => void }) {
  const session = useSearchId();
  const [typed, setTyped] = useState(!me.places_available);
  const [found, setFound] = useState<Listing | null>(null);
  const [name, setName] = useState("");
  const [pin, setPin] = useState("");
  const [kind, setKind] = useState<string | null>(null);
  const [near, setNear] = useState<Match[] | null>(null);
  // The shop in Orbit they're setting up here too: its details are filled in.
  const [from, setFrom] = useState<OtherShop | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function make(different = false) {
    if (!kind) return setErr("Pick what kind of place it is.");
    setBusy(true);
    setErr(null);
    try {
      onMade(
        await createBusiness(
          found
            ? { name: found.name, category: kind, google_place_id: found.place_id, places_session: session }
            : { name: name.trim(), category: kind, pincode: pin, confirm_distinct: different },
        ),
        from,
      );
    } catch (e) {
      if (e instanceof ApiError && e.code === "similar_exists") setNear((e.data.matches as Match[]) ?? []);
      else if (e instanceof ApiError && e.code === "already_claimed" && found) setFound({ ...found, claimed: true, business_id: e.data.business_id as string, business_name: e.data.business_name as string });
      else setErr(words(e));
      setBusy(false);
    }
  }
  function use(o: OtherShop) {
    setFrom(o);
    setName(o.facts.name ?? o.name);
    setKind(o.facts.kind);
    setPin(o.facts.address?.match(/\b[1-9]\d{2}\s?\d{3}\b/)?.[0].replace(/\s/, "") ?? "");
    setTyped(true);
    onNamed(o.facts.name ?? o.name);
  }
  const fromOrbit = !from && orbit.length > 0 && (
    <section className="cv rows" style={{ marginBottom: 20 }}>
      {orbit.slice(0, 4).map((o) => (
        <div key={o.id}>
          <span className="mk">
            <Mark of="orbit" size={22} />
          </span>
          <span className="grow">
            <b>{o.name}</b>
            <span className="sm one">In Orbit already, {o.facts.address || kindWords(o.facts.kind).toLowerCase()}</span>
          </span>
          <button type="button" className="btn s" aria-label={`Use ${o.name}`} onClick={() => use(o)}>
            Use it
          </button>
        </div>
      ))}
    </section>
  );
  const kinds = (
    <>
      <span className="lab">What kind of place is it?</span>
      <div className="chips">
        {SHOP_KINDS.map(([k, label]) => (
          <button key={k} type="button" className={`chip ${kind === k ? "on" : ""}`} aria-pressed={kind === k} onClick={() => setKind(k)}>
            {label}
          </button>
        ))}
      </div>
    </>
  );
  const go = (ready: boolean) => (
    <>
      {err && <Oops>{err}</Oops>}
      <button type="button" className="btn wide" style={{ marginTop: 22 }} disabled={busy || !ready || !kind} onClick={() => make()}>
        {busy ? "Setting it up…" : "Continue"}
      </button>
    </>
  );

  if (near)
    return (
      <>
        <h1>Is it one of these?</h1>
        <p className="lead">They’re on Footfall already, near {pin}.</p>
        <div className="stack">
          {near.map((m) => (
            <AlreadyHere key={m.business_id} id={m.business_id} name={m.name} onSent={onSent} />
          ))}
          <button type="button" className="btn wide" disabled={busy} onClick={() => make(true)}>
            No, mine is a different place
          </button>
          <button type="button" className="lk" onClick={() => setNear(null)}>
            Change the name or pincode
          </button>
        </div>
        {err && <Oops>{err}</Oops>}
      </>
    );
  if (found)
    return (
      <>
        <h1>Is this you?</h1>
        <p className="lead">Customers see this name.</p>
        <div className="cv pad">
          <h3>{found.name}</h3>
          <p className="m" style={{ marginTop: 6 }}>
            {found.address}
          </p>
        </div>
        <button
          type="button"
          className="lk"
          style={{ marginTop: 4 }}
          onClick={() => {
            setFound(null);
            onNamed("");
          }}
        >
          Choose a different one
        </button>
        {found.claimed && found.business_id ? (
          <AlreadyHere id={found.business_id} name={found.business_name ?? found.name} onSent={onSent} />
        ) : (
          <>
            {kinds}
            {go(true)}
          </>
        )}
      </>
    );
  if (typed)
    return (
      <>
        <h1>Your business</h1>
        <p className="lead">{from ? "Filled in from Orbit, and the two share these details from now on. A change here goes there too." : "Customers see this name."}</p>
        {fromOrbit}
        <div className="stack">
          <input
            className="field"
            placeholder="Business name"
            aria-label="Business name"
            autoComplete="organization"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              onNamed(e.target.value);
            }}
          />
          <input className="field n" inputMode="numeric" maxLength={6} placeholder="Pincode" aria-label="Pincode" autoComplete="postal-code" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} />
        </div>
        {kinds}
        {go(!!name.trim() && pin.length === 6)}
        {from && (
          <button
            type="button"
            className="lk"
            style={{ marginTop: 6 }}
            onClick={() => {
              setFrom(null);
              setName("");
              setPin("");
              setKind(null);
              setTyped(!me.places_available);
              onNamed("");
            }}
          >
            It’s a different shop
          </button>
        )}
        {me.places_available && !from && (
          <button type="button" className="lk" style={{ marginTop: 6 }} onClick={() => setTyped(false)}>
            Search Google Maps instead
          </button>
        )}
      </>
    );
  return (
    <>
      <h1>Find your business</h1>
      <p className="lead">{orbit.length ? "Use the one you have in Orbit, or search the name you have on Google Maps." : "Search the name you have on Google Maps."}</p>
      {fromOrbit}
      <FindListing
        session={session}
        autoFocus
        onPick={(l) => {
          setFound(l);
          onNamed(l.name);
        }}
      />
      <button type="button" className="lk" style={{ marginTop: 8 }} onClick={() => setTyped(true)}>
        I’m not on Google Maps
      </button>
    </>
  );
}

/* ---------- prices ---------- */

const minorOf = (l: Line) => Math.round(parseFloat(l.price) * 100);
const filled = (l: Line) => !!l.name.trim() && minorOf(l) >= 0;

function PricesStep({ business, lines, setLines, onDone }: { business: Business; lines: Line[]; setLines: (l: Line[]) => void; onDone: () => void }) {
  const [saved, setSaved] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const ready = lines.filter(filled);
  const set = (i: number, p: Partial<Line>) => setLines(lines.map((l, j) => (j === i ? { ...l, ...p } : l)));
  async function save() {
    setBusy(true);
    setErr(null);
    try {
      for (const l of ready) {
        // Pressing the button again after a failure must not add the first ones twice.
        if (saved.includes(l.name.trim())) continue;
        await api(`businesses/${business.id}/services`, { method: "POST", body: JSON.stringify({ name: l.name.trim(), item_type: "service", price_minor: minorOf(l), duration_minutes: Number(l.minutes) }) });
        setSaved((s) => [...s, l.name.trim()]);
      }
      onDone();
    } catch (e) {
      setErr(words(e));
      setBusy(false);
    }
  }
  return (
    <>
      <h1>Your prices</h1>
      <p className="lead">Footfall only quotes what you type here. Leave a price empty and it isn’t added.</p>
      <div className="cv rows">
        {lines.map((l, i) => (
          <div key={i} className="pline">
            <span className="grow">
              <input className="bare" aria-label="Service" placeholder="Name of the service" value={l.name} onChange={(e) => set(i, { name: e.target.value })} />
              <select className="bare sm" aria-label={`How long ${l.name || "it"} takes`} value={l.minutes} onChange={(e) => set(i, { minutes: e.target.value })}>
                {LENGTHS.map((n) => (
                  <option key={n} value={n}>
                    {n < 60 ? `${n} minutes` : n % 60 ? `${Math.floor(n / 60)} h ${n % 60} min` : `${n / 60} ${n === 60 ? "hour" : "hours"}`}
                  </option>
                ))}
              </select>
            </span>
            <label className="price">
              ₹<input inputMode="decimal" aria-label={`Price of ${l.name || "this service"}`} value={l.price} onChange={(e) => set(i, { price: e.target.value.replace(/[^\d.]/g, "") })} />
            </label>
          </div>
        ))}
        <button type="button" onClick={() => setLines([...lines, { name: "", minutes: "30", price: "" }])}>
          <Ic name="plus" size={18} />
          <b className="grow">Add another</b>
        </button>
      </div>
      {err && <Oops>{err}</Oops>}
      <button type="button" className={`btn wide ${ready.length ? "" : "o"}`} style={{ marginTop: 18 }} disabled={busy} onClick={ready.length ? save : onDone}>
        {busy ? "Saving…" : ready.length ? "Continue" : "I’ll add them later"}
      </button>
    </>
  );
}

/* ---------- hours ---------- */

function HoursStep({ business, known, onDone }: { business: Business; known: DayHours[] | null; onDone: (hours: DayHours[]) => void }) {
  const [from, setFrom] = useState(known?.[0]?.opens_at ?? "10:00");
  const [to, setTo] = useState(known?.[0]?.closes_at ?? "20:00");
  const [open, setOpen] = useState(known?.map((d) => d.weekday) ?? [0, 1, 2, 3, 4, 5]);
  // Orbit knows different times for different days: keep each one.
  const [days, setDays] = useState<Day[] | null>(() => (known?.some((d) => d.opens_at !== known[0].opens_at || d.closes_at !== known[0].closes_at) ? toDays(known) : null));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function save() {
    const rows = days ? toRows(days) : open.map((weekday) => ({ weekday, opens_at: from, closes_at: to }));
    if (!rows.length) return setErr("Pick at least one day.");
    const bad = wrongHours(rows);
    if (bad) return setErr(days ? bad : "The closing time has to be after the opening time.");
    setBusy(true);
    setErr(null);
    try {
      await api(`businesses/${business.id}/hours`, { method: "PUT", body: JSON.stringify(rows) });
      onDone(rows);
    } catch (e) {
      setErr(words(e));
      setBusy(false);
    }
  }
  return (
    <>
      <h1>When are you open?</h1>
      <p className="lead">{known ? "Filled in from Orbit. Check them: Footfall never books outside these." : "Footfall never books outside these. Lunch breaks and odd days can wait: set them later under Team and hours."}</p>
      {days ? (
        <DaysEditor days={days} onChange={setDays} />
      ) : (
        <>
          <div className="row">
            <input className="field" type="time" aria-label="Opens at" value={from} onChange={(e) => e.target.value && setFrom(e.target.value)} />
            <span className="m">to</span>
            <input className="field" type="time" aria-label="Closes at" value={to} onChange={(e) => e.target.value && setTo(e.target.value)} />
          </div>
          <span className="lab">Open on</span>
          <div className="week7">
            {DAYS.map((d, i) => {
              const on = open.includes(i);
              return (
                <button key={d} type="button" className={`chip ${on ? "on" : ""}`} aria-pressed={on} onClick={() => setOpen(on ? open.filter((x) => x !== i) : [...open, i].sort())}>
                  {d}
                </button>
              );
            })}
          </div>
          <p className="m" style={{ marginTop: 14 }}>
            {open.length ? `${clock(toMinutes(from))} to ${clock(toMinutes(to))}, ${open.length === 7 ? "every day" : `closed ${DAYS.filter((_, i) => !open.includes(i)).join(", ")}`}.` : "No days picked."}
          </p>
        </>
      )}
      {err && <Oops>{err}</Oops>}
      <button type="button" className="btn wide" style={{ marginTop: 18 }} disabled={busy} onClick={save}>
        {busy ? "Saving…" : "Continue"}
      </button>
    </>
  );
}

/* ---------- two old logins ---------- */

/** For someone who used Orbit and Footfall with two logins: they're signed in
    with the one that stays, and prove the other once. */
function BringShop({ account, onBack, onDone }: { account: string; onBack: () => void; onDone: () => void }) {
  const [email, setEmail] = useState(account);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function connect(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const token = await oldLoginToken(email.trim(), password).catch((e) => {
        throw (e as { code?: string }).code === "invalid_credentials" ? new Error("That isn’t the email and password you used for Footfall.") : e;
      });
      await api("account/connect", { method: "POST", body: JSON.stringify({ footfall_token: token }) });
      onDone();
    } catch (e) {
      setErr(words(e));
      setBusy(false);
    }
  }
  return (
    <form onSubmit={connect}>
      <h1>Bring your shop here</h1>
      <p className="lead">Type the email and password you used for Footfall before. After this, {account || "this login"} opens both.</p>
      <div className="stack">
        <input className="field" type="email" aria-label="Footfall email" placeholder="Footfall email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <input className="field" type="password" aria-label="Footfall password" placeholder="Footfall password" autoComplete="off" required autoFocus value={password} onChange={(e) => setPassword(e.target.value)} />
        {err && <Oops>{err}</Oops>}
        <button className="btn wide" disabled={busy}>
          {busy ? "Checking…" : "Bring my shop"}
        </button>
        <button type="button" className="btn o wide" disabled={busy} onClick={onBack}>
          Set up a new shop instead
        </button>
      </div>
    </form>
  );
}

/* ---------- all of it ---------- */

export function Setup({ account, orbitNext, onDone, onSignOut }: { account: string; orbitNext: string | null; onDone: (to: string) => void; onSignOut?: () => void }) {
  const { refresh, select, business: existing } = useBusiness();
  const [me, setMe] = useState<Me | null>(null);
  const [failed, setFailed] = useState(false);
  const [claims, setClaims] = useState<Claim[]>([]);
  const [sent, setSent] = useState<"join" | "dispute" | null>(null);
  const [bring, setBring] = useState(false);
  const [name, setName] = useState("");
  const [made, setMade] = useState<Business | null>(null);
  const [lines, setLines] = useState<Line[]>([]);
  const [orbit, setOrbit] = useState<OtherShop[]>([]);
  const [from, setFrom] = useState<OtherShop | null>(null);
  const [at, setAt] = useState<"prices" | "hours" | "done">("prices");

  const load = useCallback(() => {
    setFailed(false);
    api<Me>("me").then(setMe).catch(() => setFailed(true));
    api<Claim[]>("claim-requests/mine")
      .then((rows) => setClaims(rows.filter((c) => c.status === "pending")))
      .catch(() => {});
    orbitShops().then(setOrbit);
  }, []);
  useEffect(load, [load]);

  /** Everything is said now: from here on the two share it. If Orbit doesn't
      answer, the Business page asks later. */
  async function share(b: Business, hours: DayHours[]) {
    if (!from) return;
    const { address, website, about } = from.facts;
    await sameShop(b.id, from.id, { name: b.name, kind: b.category, address: b.address ?? address, hours, website, about }).catch(() => {});
    refresh();
  }

  const waiting = !made && (!!sent || claims.length > 0);
  // The page opens by itself once the owner lets them in.
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(refresh, 15_000);
    return () => clearInterval(timer);
  }, [waiting, refresh]);
  // A shop that appeared without being made here: let in, or brought over.
  useEffect(() => {
    if (existing && !made) onDone("/dashboard");
  }, [existing, made]); // eslint-disable-line react-hooks/exhaustive-deps

  const codes = !!me?.otp_available;
  const phoneFirst = codes && !me?.phone_verified && !made;
  const skip = codes ? 1 : 0;
  const total = 4 + skip;
  const step = made ? { prices: 2, hours: 3, done: 4 }[at] + skip : phoneFirst ? 1 : 1 + skip;
  const priced = lines.find(filled);
  const shown = made?.name || name.trim();
  const ownsNothing = !made && !waiting && !bring;

  const stage =
    made && at !== "hours" && priced ? (
      <Talk key={at} name={priced.name.trim()} minor={minorOf(priced)} minutes={Number(priced.minutes)} anim={at === "done"} />
    ) : (
      <div>
        <div className="huge">{made && at === "prices" ? "Type a price to see the chat." : shown || "Your business goes here."}</div>
        <p className="cap2">{made ? (at === "prices" ? "We show you what a customer would read." : "Bookings only when you’re open.") : shown ? "Customers write to you. Footfall answers and books." : "It takes about three minutes."}</p>
      </div>
    );

  return (
    <Split
      mood={made && at !== "hours" && priced ? "set s3" : "set"}
      step={me && !waiting && !bring ? [step, total] : undefined}
      stage={stage}
      stageMid={!!(made && at !== "hours" && priced)}
      foot={
        <span className="sm who-in">
          {account && <span className="one">Signed in as {account}</span>}
          {onSignOut && (
            <button type="button" className="lk" onClick={onSignOut}>
              Sign out
            </button>
          )}
        </span>
      }
    >
      {failed && !me ? (
        <Trouble text="We couldn’t start. Check your internet and try again." onRetry={load} />
      ) : !me ? (
        <span className="sk" style={{ width: "60%", marginTop: 20 }} />
      ) : waiting ? (
        <>
          <h1>{sent === "dispute" ? "We’ll call you" : "Waiting for the owner"}</h1>
          <p className="lead">{sent === "dispute" ? "We’re checking who runs the shop. You’ll hear from us on your number." : `${claims[0]?.business_name ?? "Your shop"} opens here as soon as the owner lets you in. You can leave this page open.`}</p>
          <button type="button" className="btn wide" onClick={refresh}>
            Check now
          </button>
        </>
      ) : bring ? (
        <BringShop account={account} onBack={() => setBring(false)} onDone={refresh} />
      ) : made && at === "prices" ? (
        <PricesStep business={made} lines={lines} setLines={setLines} onDone={() => setAt("hours")} />
      ) : made && at === "hours" ? (
        <HoursStep
          business={made}
          known={from?.facts.hours ?? null}
          onDone={(hours) => {
            void share(made, hours);
            setAt("done");
          }}
        />
      ) : made ? (
        <>
          <h1>That’s the setup</h1>
          <p className="lead">{priced ? "The chat uses your own price. " : ""}Nobody gets a reply until you connect WhatsApp, so look around first if you like.</p>
          <div className="stack">
            {orbitNext && (
              <a href={orbitNext} className="btn wide" onClick={clearThen}>
                Next, set up Orbit
              </a>
            )}
            <button type="button" className={`btn wide ${orbitNext ? "o" : ""}`} onClick={() => onDone("/dashboard/settings#whatsapp")}>
              Connect WhatsApp
            </button>
            <button type="button" className="btn o wide" onClick={() => onDone("/dashboard")}>
              Open Footfall
            </button>
          </div>
          {priced && (
            <div className="op" style={{ marginTop: 22 }}>
              <Talk name={priced.name.trim()} minor={minorOf(priced)} minutes={Number(priced.minutes)} />
            </div>
          )}
        </>
      ) : phoneFirst ? (
        // Their number may be the one a shop invited: then it opens right here.
        <PhoneStep
          me={me}
          onDone={() => {
            refresh();
            load();
          }}
        />
      ) : (
        <FindStep
          me={me}
          orbit={orbit}
          onNamed={setName}
          onSent={(kind) => {
            setSent(kind);
            load();
          }}
          onMade={(b, o) => {
            setMade(b);
            setFrom(o);
            setLines((USUAL[b.category] ?? USUAL.other).map(([n, m]) => ({ name: n, minutes: String(m), price: "" })));
            select(b.id);
            refresh();
          }}
        />
      )}
      {ownsNothing && me?.login === "blackspace" && oldLoginConfigured && (
        <p className="sm" style={{ marginTop: 22 }}>
          Already have a shop on Footfall?{" "}
          <button type="button" className="ul" onClick={() => setBring(true)}>
            Bring it to this login
          </button>
        </p>
      )}
    </Split>
  );
}
