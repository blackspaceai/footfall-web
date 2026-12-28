"use client";

/* How Footfall works for this shop: the number it answers, how it talks, and
   where alerts go. The shop's own details are under Business. */

import { useCallback, useEffect, useRef, useState } from "react";
import { Hero, Ic, Loading, Sheet, Switch, Trouble, useSay } from "@/app/bx/kit";
import { api, type Business } from "@/lib/api";
import { useBusiness } from "@/lib/business-context";
import { useSummary } from "@/lib/summary";
import { PushControls } from "../alerts-sheet";
import { phone } from "../day";

type Wa = { connected: boolean; phone_number_id: string | null; display_phone: string | null; status: string | null; missed_call_url: string | null };
type Test = { ok: boolean; detail?: string; display_phone_number?: string; verified_name?: string };

const LANGUAGES: [string, string, string][] = [
  ["en,hi", "The customer’s own, English or Hindi", "Hinglish is fine too"],
  ["en,hi,te", "The customer’s own, with Telugu", "English, Hindi or Telugu"],
  ["en", "Always English", ""],
  ["hi", "Always Hindi", ""],
  ["te", "Always Telugu", ""],
];

function ConnectSheet({ businessId, wa, onClose, onDone }: { businessId: string; wa: Wa; onClose: () => void; onDone: () => void }) {
  const say = useSay();
  const [id, setId] = useState(wa.phone_number_id ?? "");
  const [key, setKey] = useState("");
  const [waba, setWaba] = useState("");
  const [shown, setShown] = useState(wa.display_phone ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function connect() {
    setBusy(true);
    setErr(null);
    try {
      await api(`businesses/${businessId}/wa-account`, {
        method: "PUT",
        body: JSON.stringify({ phone_number_id: id.trim(), access_token: key.trim(), waba_id: waba.trim() || null, display_phone: shown.trim() || null }),
      });
      onDone();
      onClose();
      say("Connected. Press Test to check Meta agrees.");
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <Sheet
      title={wa.connected ? "Change the connection" : "Connect WhatsApp"}
      onClose={onClose}
      foot={
        <>
          {err && <p className="msg wide">{err}</p>}
          <button type="button" className="btn" disabled={busy || id.trim().length < 5 || key.trim().length < 20} onClick={connect}>
            {busy ? "Connecting…" : "Connect"}
          </button>
        </>
      }
    >
      <p className="m">These come from your WhatsApp Business account at Meta. Open developers.facebook.com, choose your app, then WhatsApp, then API Setup.</p>
      <label className="lab" htmlFor="wa-shown">
        Your WhatsApp number
      </label>
      <input id="wa-shown" className="field" type="tel" placeholder="+91 98765 43210" value={shown} onChange={(e) => setShown(e.target.value)} />
      <label className="lab" htmlFor="wa-id">
        Phone number ID
      </label>
      <input id="wa-id" className="field n" inputMode="numeric" autoComplete="off" value={id} onChange={(e) => setId(e.target.value)} />
      <label className="lab" htmlFor="wa-key">
        Access token
      </label>
      <input id="wa-key" className="field" type="password" autoComplete="off" value={key} onChange={(e) => setKey(e.target.value)} />
      <p className="sm" style={{ marginTop: 8 }}>
        Use a permanent one. The temporary one stops working after a day.
      </p>
      <label className="lab" htmlFor="wa-acc">
        WhatsApp Business account ID
      </label>
      <input id="wa-acc" className="field n" inputMode="numeric" autoComplete="off" placeholder="Optional" value={waba} onChange={(e) => setWaba(e.target.value)} />
    </Sheet>
  );
}

function WhatsApp({ businessId, wa, reload }: { businessId: string; wa: Wa; reload: () => void }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  async function test() {
    setBusy(true);
    setResult(null);
    try {
      const r = await api<Test>(`businesses/${businessId}/wa-account/test`, { method: "POST" });
      setResult({ ok: r.ok, text: r.ok ? ["Meta says it’s working.", r.verified_name, r.display_phone_number].filter(Boolean).join(" ") : (r.detail ?? "Meta didn’t accept the connection.") });
    } catch (e) {
      setResult({ ok: false, text: (e as Error).message });
    }
    setBusy(false);
  }
  return (
    <section id="whatsapp" className="cv pad">
      <div className="ph2">
        <h2>WhatsApp</h2>
        <span className={`tag ${wa.connected ? "ok" : "wn"}`}>{wa.connected ? "Connected" : "Not connected"}</span>
      </div>
      <p className="m">{wa.connected ? `Customers write to ${wa.display_phone ? phone(wa.display_phone) : "your number"}, and Footfall answers.` : "Footfall can’t reply to anyone until your WhatsApp number is connected."}</p>
      <div className="ac" style={{ marginTop: 14 }}>
        {wa.connected && (
          <button type="button" className="btn s" disabled={busy} onClick={test}>
            {busy ? "Testing…" : "Test it"}
          </button>
        )}
        <button type="button" className={`btn s ${wa.connected ? "o" : ""}`} onClick={() => setOpen(true)}>
          {wa.connected ? "Change" : "Connect WhatsApp"}
        </button>
      </div>
      {result && (
        <p className="msg" role="status" style={result.ok ? { color: "var(--ok)" } : undefined}>
          {result.text}
        </p>
      )}
      {open && <ConnectSheet businessId={businessId} wa={wa} onClose={() => setOpen(false)} onDone={reload} />}
    </section>
  );
}

function BookingCode({ wa }: { wa: Wa }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const say = useSay();
  const digits = wa.display_phone?.replace(/\D/g, "");
  const link = digits ? `https://wa.me/${digits}?text=Hi!` : null;
  useEffect(() => {
    if (!link) return;
    import("qrcode").then((QR) => canvas.current && QR.toCanvas(canvas.current, link, { width: 296, margin: 2, color: { dark: "#0a0b0c", light: "#ffffff" } }));
  }, [link]);
  const copy = (text: string) =>
    navigator.clipboard.writeText(text).then(
      () => say("Copied."),
      () => say("Your browser didn’t allow copying.", { bad: true }),
    );
  if (!link) return null;
  return (
    <>
      <section className="cv pad qr">
        <canvas ref={canvas} aria-label="A code that opens a WhatsApp chat with you" />
        <div>
          <h2>Your booking code</h2>
          <p className="m" style={{ margin: "6px 0 14px" }}>
            Put it on the counter or the door. People scan it to start a chat with you.
          </p>
          <div className="ac">
            <button
              type="button"
              className="btn s"
              onClick={() => {
                const a = document.createElement("a");
                a.download = "book-on-whatsapp.png";
                a.href = canvas.current!.toDataURL("image/png");
                a.click();
              }}
            >
              Download
            </button>
            <button type="button" className="btn o s" onClick={() => copy(link)}>
              Copy link
            </button>
          </div>
        </div>
      </section>
      {wa.missed_call_url && (
        <section className="cv pad">
          <h2>Missed calls</h2>
          <p className="m" style={{ margin: "6px 0 14px" }}>
            Footfall can message people whose call you missed. Give this address to your phone company, such as Exotel or Knowlarity, for unanswered calls.
          </p>
          <button type="button" className="btn o s" onClick={() => copy(wa.missed_call_url!)}>
            Copy the address
          </button>
        </section>
      )}
    </>
  );
}

type Field = "languages" | "agent_notes" | "review_link" | "owner_wa_phone";

function EditSheet({ business, field, onClose, onDone }: { business: Business; field: Field; onClose: () => void; onDone: () => void }) {
  const say = useSay();
  const lang = (business.languages ?? ["en", "hi"]).join(",");
  const [v, setV] = useState(field === "languages" ? lang : field === "owner_wa_phone" ? phone(business[field]) : (business[field] ?? ""));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const title = { languages: "Which language?", agent_notes: "What should Footfall know?", review_link: "Google review link", owner_wa_phone: "Your alert number" }[field];
  async function save() {
    const text = v.trim();
    if (field === "review_link" && text && !/^https:\/\/\S+\.\S+/.test(text)) return setErr("Paste the whole link, starting with https://");
    setBusy(true);
    setErr(null);
    try {
      await api(`businesses/${business.id}`, { method: "PATCH", body: JSON.stringify({ [field]: field === "languages" ? text.split(",") : text || null }) });
      onDone();
      onClose();
      say("Saved. Footfall uses it from the next message.");
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <Sheet
      title={title}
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
      {field === "languages" && (
        <div className="stack" role="group" aria-label={title}>
          {LANGUAGES.map(([key, name, hint]) => (
            <button key={key} type="button" className={`pick ${v === key ? "on" : ""}`} aria-pressed={v === key} onClick={() => setV(key)}>
              <span className="grow">
                <b>{name}</b>
                {hint && (
                  <>
                    <br />
                    <span className="sm">{hint}</span>
                  </>
                )}
              </span>
              {v === key && <Ic name="tick" weight={2.2} />}
            </button>
          ))}
        </div>
      )}
      {field === "agent_notes" && (
        <>
          <p className="m" style={{ marginBottom: 14 }}>
            Parking, which floor, how to pay, house rules. Footfall uses it when customers ask.
          </p>
          <textarea className="field" rows={7} aria-label={title} placeholder="We’re on the first floor. Parking is behind the building. UPI and cards are fine." value={v} onChange={(e) => setV(e.target.value)} />
        </>
      )}
      {field === "review_link" && (
        <>
          <p className="m" style={{ marginBottom: 14 }}>
            Footfall sends it about two hours after someone comes in, asking for a review. Leave it empty to not ask.
          </p>
          <input className="field" type="url" aria-label={title} placeholder="https://g.page/r/…/review" value={v} onChange={(e) => setV(e.target.value)} />
        </>
      )}
      {field === "owner_wa_phone" && (
        <>
          <p className="m" style={{ marginBottom: 14 }}>
            New bookings and the day’s summary go to this WhatsApp number.
          </p>
          <input className="field" type="tel" aria-label={title} placeholder="98765 43210" value={v} onChange={(e) => setV(e.target.value)} />
        </>
      )}
    </Sheet>
  );
}

export default function SettingsPage() {
  const { business, refresh } = useBusiness();
  const { reload } = useSummary();
  const say = useSay();
  const [wa, setWa] = useState<Wa | null>(null);
  const [failed, setFailed] = useState(false);
  const [edit, setEdit] = useState<Field | null>(null);
  const [busy, setBusy] = useState(false);
  const id = business?.id;
  const owner = business?.role === "owner";

  const load = useCallback(() => {
    if (!id || !owner) return;
    setFailed(false);
    api<Wa>(`businesses/${id}/wa-account`).then(setWa).catch(() => setFailed(true));
  }, [id, owner]);
  useEffect(load, [load]);
  // A link to one card: it isn't there until the page has loaded.
  const ready = !!wa;
  useEffect(() => {
    if (ready && window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView({ block: "center" });
  }, [ready]);

  if (!business) return null;
  if (!owner)
    return (
      <>
        <Hero title="Settings" />
        <div className="cv pad m">Only the owner can change these.</div>
      </>
    );

  async function live(is_live: boolean) {
    setBusy(true);
    try {
      await api(`businesses/${id}`, { method: "PATCH", body: JSON.stringify({ is_live }) });
      refresh();
      reload();
      say(is_live ? "Footfall is answering again." : "Paused. Messages are saved, and nobody gets a reply.");
    } catch (e) {
      say((e as Error).message, { bad: true });
    }
    setBusy(false);
  }
  const lang = (business.languages ?? ["en", "hi"]).join(",");
  const rows: [Field, string, string][] = [
    ["languages", "Language", LANGUAGES.find((l) => l[0] === lang)?.[1] ?? LANGUAGES[0][1]],
    ["agent_notes", "What it should know", business.agent_notes || "Parking, payment, house rules"],
    ["review_link", "Ask for Google reviews", business.review_link ? "Two hours after a visit" : "Off. Add your review link"],
    ["owner_wa_phone", "Alerts on WhatsApp", business.owner_wa_phone ? phone(business.owner_wa_phone) : "Off. Add your number"],
  ];

  return (
    <>
      <Hero title="Settings" sub="Changes work from the next message on." />
      {failed && !wa ? (
        <Trouble text="We couldn’t load your settings. Check your internet and try again." onRetry={load} />
      ) : !wa ? (
        <Loading rows={5} />
      ) : (
        <div className="two2">
          <div className="stack">
            <WhatsApp
              businessId={business.id}
              wa={wa}
              reload={() => {
                load();
                reload();
              }}
            />
            <section className="cv rows">
              <div>
                <span className="grow">
                  <b>{business.is_live ? "Footfall is answering" : "Footfall is paused"}</b>
                  <br />
                  <span className="sm">{business.is_live ? "Pause it and messages are only saved." : "Messages are saved. Nobody gets a reply."}</span>
                </span>
                <Switch on={business.is_live} disabled={busy} label="Footfall is answering" onChange={live} />
              </div>
              {rows.map(([field, name, now]) => (
                <button key={field} type="button" onClick={() => setEdit(field)}>
                  <span className="grow">
                    <b>{name}</b>
                    <span className="sm one">{now}</span>
                  </span>
                  <Ic name="next" size={18} />
                </button>
              ))}
            </section>
          </div>
          <div className="stack">
            <section id="alerts" className="cv pad">
              <h2 style={{ marginBottom: 6 }}>Notifications on this device</h2>
              <PushControls />
            </section>
            <BookingCode wa={wa} />
          </div>
        </div>
      )}
      {edit && <EditSheet business={business} field={edit} onClose={() => setEdit(null)} onDone={refresh} />}
    </>
  );
}
