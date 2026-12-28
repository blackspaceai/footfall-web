"use client";

/* Every WhatsApp chat. Footfall answers; writing here takes the chat over, and
   it goes back to Footfall after RELEASE_MINUTES without a word from you. */

import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { Av, Hero, Ic, Loading, Trouble, Oops } from "@/app/bx/kit";
import { api, notSent } from "@/lib/api";
import { useBusiness } from "@/lib/business-context";
import { useSummary } from "@/lib/summary";
import { addDays, ago, phone, useShopTime, who } from "../day";

type Chat = {
  id: string;
  customer_id: string;
  customer_name: string | null;
  customer_phone: string;
  status: "agent" | "human";
  handed_off_at: string | null;
  last_message_at: string | null;
  last_preview: string | null;
  /** Yours to answer, and they wrote last. */
  waiting: boolean;
};
type Msg = { direction: "in" | "out"; sender: string; body: string | null; created_at: string; delivered: boolean };

const RELEASE_MINUTES = 120;
/** An id from a link, or nothing when the link is broken: then it's just the page. */
const id36 = (x: string | null) => (x && /^[0-9a-f-]{36}$/i.test(x) ? x : null);
const minutesLeft = (at: string) => Math.max(0, Math.round(RELEASE_MINUTES - (Date.now() - new Date(at).getTime()) / 60_000));

function Thread({ chat, onBack, onChange }: { chat: Chat; onBack: () => void; onChange: () => void }) {
  const t = useShopTime();
  const [msgs, setMsgs] = useState<Msg[] | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const last = useRef("");
  const yours = chat.status === "human";
  const name = who(chat);

  const load = useCallback(
    () =>
      api<Msg[]>(`conversations/${chat.id}/messages`)
        .then((m) => {
          setMsgs(m);
          setFailed(false);
        })
        .catch(() => setFailed(true)),
    [chat.id],
  );
  useEffect(() => {
    load();
    const timer = setInterval(() => document.visibilityState === "visible" && load(), 10_000);
    return () => clearInterval(timer);
  }, [load]);
  // As tall as what's typed, up to a few lines.
  useEffect(() => {
    const el = field.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight + 2}px`;
  }, [text]);
  // Follow new messages; stay put while someone reads older ones. By the last
  // one's time, not how many: a long chat always has the latest 200.
  useEffect(() => {
    const n = msgs?.at(-1)?.created_at ?? "";
    if (n === last.current) return;
    last.current = n;
    const el = box.current;
    if (!el) return;
    if (el.scrollHeight > el.clientHeight + 4) el.scrollTop = el.scrollHeight;
    else el.lastElementChild?.scrollIntoView({ block: "nearest" });
  }, [msgs]);

  async function run(fn: () => Promise<unknown>) {
    setBusy(true);
    setErr(null);
    try {
      await fn();
      await load();
      onChange();
      return true;
    } catch (e) {
      setErr(notSent(e));
      load(); // It's in the chat, marked as not delivered.
      return false;
    } finally {
      setBusy(false);
    }
  }
  async function send(e?: React.FormEvent) {
    e?.preventDefault();
    const body = text.trim();
    if (busy || !body) return;
    setText(""); // Now, not when it has gone: they may already be typing the next one.
    if (!(await run(() => api(`conversations/${chat.id}/reply`, { method: "POST", body: JSON.stringify({ body }) })))) setText((next) => (next.trim() ? `${body}\n${next}` : body));
  }

  const dayOf = (ts: string) => {
    const d = t.ymd(ts);
    const today = t.today();
    return d === today ? "Today" : d === addDays(today, -1) ? "Yesterday" : new Date(ts).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: t.tz });
  };

  return (
    <>
      <div className="ch">
        <button type="button" className="ib op" style={{ marginLeft: -12 }} onClick={onBack} aria-label="Back to messages">
          <Ic name="back" />
        </button>
        <Av name={name} />
        <span className="grow">
          <b className="one">{name}</b>
          <span className="sm">{chat.customer_name ? phone(chat.customer_phone) : "WhatsApp"}</span>
        </span>
        <a className="btn o s" href={`tel:+${chat.customer_phone.replace(/\D/g, "")}`}>
          Call
        </a>
      </div>
      <div className="who">
        <i className={`led ${yours ? "off" : ""}`} />
        <span className="grow">
          {yours ? "You’re replying" : "Footfall is replying"}
          {yours && chat.handed_off_at && (
            <>
              <br />
              <span className="sm">Footfall takes over again {minutesLeft(chat.handed_off_at) ? `in ${minutesLeft(chat.handed_off_at)} minutes, if you don’t write` : "shortly"}</span>
            </>
          )}
        </span>
        <button type="button" className="btn o s" disabled={busy} onClick={() => run(() => api(`conversations/${chat.id}`, { method: "PATCH", body: JSON.stringify({ status: yours ? "agent" : "human" }) }))}>
          {yours ? "Hand back" : "Take over"}
        </button>
      </div>
      <div className="chatb" ref={box}>
        {msgs === null && failed ? (
          <Trouble text="We couldn’t load this chat. Check your internet and try again." onRetry={load} />
        ) : msgs === null ? (
          <span className="sk" style={{ width: "50%" }} />
        ) : (
          msgs.map((m, i) => {
            const out = m.direction === "out";
            const day = dayOf(m.created_at);
            return (
              <div key={i} style={{ display: "contents" }}>
                {(i === 0 || dayOf(msgs[i - 1].created_at) !== day) && <div className="bub x">{day}</div>}
                <div className={`bub ${out ? (m.sender === "owner" ? "o" : "h") : ""}`}>
                  {m.body ?? "Sent something Footfall can’t show here"}
                  <small>
                    {t.time(m.created_at)}
                    {out && !m.delivered && ". Not delivered"}
                  </small>
                </div>
              </div>
            );
          })
        )}
      </div>
      {err && <Oops>{err}</Oops>}
      <form className="say" onSubmit={send}>
        <textarea
          ref={field}
          rows={1}
          className="field grow"
          placeholder={`Message ${chat.customer_name ?? "them"}`}
          aria-label={`Message ${name}`}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            // Enter sends on a keyboard; on a phone it starts a new line, and
            // while a word is still being composed (Hindi, Telugu) it's not ours.
            if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing || matchMedia("(pointer: coarse)").matches) return;
            e.preventDefault();
            void send();
          }}
        />
        <button className="btn" aria-label="Send" disabled={busy || !text.trim()}>
          <Ic name="send" weight={2} />
        </button>
      </form>
    </>
  );
}

function Messages() {
  const { business } = useBusiness();
  const { reload } = useSummary();
  const q = useSearchParams();
  const [chats, setChats] = useState<Chat[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [mine, setMine] = useState(q.get("show") === "you");
  const [find, setFind] = useState("");
  // What was opened. On a computer something is always open; on a phone the
  // list shows until one is.
  const [picked, setPicked] = useState<string | null>(id36(q.get("c")));
  // The one a computer opened by itself. Kept: a new message at the top of the
  // list must not swap the chat someone is typing in.
  const [auto, setAuto] = useState<string | null>(null);
  const person = id36(q.get("who"));
  const wanted = id36(q.get("c")) ?? person;
  const id = business?.id;

  const load = useCallback(() => {
    if (!id) return;
    api<Chat[]>(`businesses/${id}/conversations${wanted ? `?wanted=${encodeURIComponent(wanted)}` : ""}`)
      .then((rows) => {
        setChats(rows);
        setFailed(false);
      })
      .catch(() => setFailed(true));
  }, [id, wanted]);
  useEffect(() => {
    load();
    const timer = setInterval(() => document.visibilityState === "visible" && load(), 10_000);
    return () => clearInterval(timer);
  }, [load]);
  const theirs = person ? chats?.find((x) => x.customer_id === person)?.id : undefined;
  useEffect(() => {
    if (theirs) setPicked((p) => p ?? theirs);
  }, [theirs]);
  const missing = !!person && !!chats && !theirs;

  const waiting = (chats ?? []).filter((c) => c.waiting);
  const s = find.trim().toLowerCase();
  const shown = [...waiting, ...(chats ?? []).filter((c) => !c.waiting)].filter((c) => (!mine || c.waiting) && (!s || `${c.customer_name ?? ""} ${c.customer_phone}`.toLowerCase().includes(s)));
  const chosen = chats?.find((c) => c.id === picked);
  const beside = chosen ?? chats?.find((c) => c.id === auto);
  // Not when a certain chat was asked for: another customer's would be wrong.
  const first = wanted ? undefined : shown[0]?.id;
  useEffect(() => {
    if (first) setAuto((a) => a ?? first);
  }, [first]);
  const change = () => {
    load();
    reload();
  };

  return (
    <div className={`inbox ${chosen ? "open" : ""}`}>
      <div className="top">
        <Hero
          title={chats === null ? "Messages" : waiting.length ? `${waiting.length} ${waiting.length > 1 ? "people are" : "person is"} waiting` : "Nobody is waiting"}
          sub="Footfall answers on WhatsApp, and asks you when it isn’t sure."
          actions={
            chats?.length ? (
              <div className="row find">
                <div className="chips">
                  <button type="button" className={`chip ${mine ? "" : "on"}`} aria-pressed={!mine} onClick={() => setMine(false)}>
                    All
                  </button>
                  <button type="button" className={`chip ${mine ? "on" : ""}`} aria-pressed={mine} onClick={() => setMine(true)}>
                    Needs you
                  </button>
                </div>
                <input className="field" type="search" placeholder="Name or number" aria-label="Find a chat" value={find} onChange={(e) => setFind(e.target.value)} />
              </div>
            ) : undefined
          }
        />
        {missing && <p className="msg" style={{ margin: "0 0 14px" }}>They haven’t written to you on WhatsApp yet, so there’s no chat.</p>}
      </div>
      {failed && !chats ? (
        <Trouble text="We couldn’t load your messages. Check your internet and try again." onRetry={load} />
      ) : chats === null ? (
        <Loading rows={5} />
      ) : chats.length === 0 ? (
        <div className="cv pad">
          <h2>No messages yet</h2>
          <p className="m" style={{ marginTop: 6 }}>When customers write to you on WhatsApp, their chats show up here.</p>
        </div>
      ) : (
        <div className="cv msgs">
          <div className="rows list">
            {shown.length === 0 && <div className="m">{s ? "Nobody by that name or number." : "Nobody is waiting for you."}</div>}
            {shown.map((c) => (
              <button key={c.id} type="button" className={c.id === beside?.id ? "sel" : ""} onClick={() => setPicked(c.id)}>
                <Av name={who(c)} />
                <span className="grow">
                  <b className="one">{who(c)}</b>
                  <span className="sm one">{c.last_preview || "No messages yet"}</span>
                </span>
                {c.waiting ? <span className="tag x">Needs you</span> : c.status === "human" ? <span className="tag">With you</span> : <span className="sm n">{c.last_message_at ? ago(c.last_message_at) : ""}</span>}
              </button>
            ))}
          </div>
          <div className="pane2 main-chat">{beside ? <Thread key={beside.id} chat={beside} onBack={() => setPicked(null)} onChange={change} /> : <p className="m none">Pick a chat to open it here.</p>}</div>
        </div>
      )}
    </div>
  );
}

/** Asked for another chat while already here: start over with that one. */
function Asked() {
  return <Messages key={useSearchParams().toString()} />;
}

export default function InboxPage() {
  return (
    <Suspense>
      <Asked />
    </Suspense>
  );
}
