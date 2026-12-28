"use client";

/* The price list. Footfall quotes from this and nothing else. */

import { useCallback, useEffect, useState } from "react";
import { Hero, Loading, Seg, Sheet, Switch, Trouble, useSay, Oops } from "@/app/bx/kit";
import { api } from "@/lib/api";
import { useBusiness } from "@/lib/business-context";
import { BLOCKED, type Service, money } from "../day";
import { Talk } from "../talk";

function ServiceSheet({ businessId, row, categories, onClose, onDone }: { businessId: string; row: Service | null; categories: string[]; onClose: () => void; onDone: () => void }) {
  const say = useSay();
  const [type, setType] = useState<"service" | "product">(row?.item_type ?? "service");
  const [name, setName] = useState(row?.name ?? "");
  const [category, setCategory] = useState(row?.category ?? "");
  const [price, setPrice] = useState(row ? String(row.price_minor / 100) : "");
  const [mins, setMins] = useState(row ? String(row.duration_minutes || 30) : "30");
  const [rebook, setRebook] = useState(row?.rebook_days ? String(row.rebook_days) : "");
  const [on, setOn] = useState(row?.is_active ?? true);
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const service = type === "service";

  async function run(fn: () => Promise<unknown>, done: string) {
    setBusy(true);
    setErr(null);
    try {
      await fn();
      onDone();
      onClose();
      say(done);
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }
  function save() {
    const minor = Math.round(parseFloat(price) * 100);
    if (!name.trim()) return setErr("Give it a name.");
    if (!(minor >= 0)) return setErr("Add the price. If it’s free, type 0.");
    if (service && !(Number(mins) >= 5)) return setErr("How long does it take? At least 5 minutes.");
    const body = {
      name: name.trim(),
      item_type: type,
      category: category.trim() || null,
      price_minor: minor,
      duration_minutes: service ? Number(mins) : 0,
      rebook_days: service && rebook ? Number(rebook) : null,
      ...(row ? { is_active: on } : {}),
    };
    run(() => (row ? api(`services/${row.id}`, { method: "PATCH", body: JSON.stringify(body) }) : api(`businesses/${businessId}/services`, { method: "POST", body: JSON.stringify(body) })), row ? "Saved." : `${body.name} is on your list.`);
  }

  if (sure && row)
    return (
      <Sheet
        title={`Delete ${row.name}?`}
        onClose={() => setSure(false)}
        foot={
          <>
            <button type="button" className="btn o" onClick={() => setSure(false)}>
              Keep it
            </button>
            <button type="button" className="btn" disabled={busy} onClick={() => run(() => api(`services/${row.id}`, { method: "DELETE" }), `${row.name} is deleted.`)}>
              Delete
            </button>
          </>
        }
      >
        <p className="m">Footfall stops quoting and booking it. Past bookings keep their price. To stop offering it for a while, turn it off instead.</p>
        {err && <Oops>{err}</Oops>}
      </Sheet>
    );

  return (
    <Sheet
      title={row ? row.name : "Add to your list"}
      onClose={onClose}
      foot={
        <>
          {err && <p className="msg wide">{err}</p>}
          {row && (
            <button type="button" className="btn o" onClick={() => setSure(true)}>
              Delete
            </button>
          )}
          <button type="button" className="btn" disabled={busy} onClick={save}>
            {busy ? "Saving…" : row ? "Save" : "Add"}
          </button>
        </>
      }
    >
      <Seg
        label="What is it?"
        value={type}
        options={[
          ["service", "Service"],
          ["product", "Product"],
        ]}
        onChange={setType}
      />
      <p className="sm" style={{ marginTop: 8 }}>
        {service ? "Takes a time slot, so people can book it." : "Footfall tells people the price. It can’t be booked."}
      </p>
      <label className="lab" htmlFor="sv-name">
        Name
      </label>
      <input id="sv-name" className="field" autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} />
      <div className="duo">
        <div>
          <label className="lab" htmlFor="sv-price">
            Price in ₹
          </label>
          <input id="sv-price" className="field n" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d.]/g, ""))} />
        </div>
        {service && (
          <div>
            <label className="lab" htmlFor="sv-mins">
              Minutes it takes
            </label>
            <input id="sv-mins" className="field n" inputMode="numeric" value={mins} onChange={(e) => setMins(e.target.value.replace(/\D/g, ""))} />
          </div>
        )}
      </div>
      <label className="lab" htmlFor="sv-cat">
        Group
      </label>
      <input id="sv-cat" className="field" list="sv-cats" placeholder="Optional" autoComplete="off" value={category} onChange={(e) => setCategory(e.target.value)} />
      <datalist id="sv-cats">
        {categories.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>
      {service && (
        <>
          <label className="lab" htmlFor="sv-again">
            Invite them back after
          </label>
          <div className="row">
            <input id="sv-again" className="field n" style={{ width: 96 }} inputMode="numeric" placeholder="28" value={rebook} onChange={(e) => setRebook(e.target.value.replace(/\D/g, ""))} />
            <span className="m">days. Leave it blank for never.</span>
          </div>
        </>
      )}
      {row && (
        <div className="cv rows" style={{ marginTop: 22 }}>
          <div>
            <span className="grow">
              <b>{on ? "Footfall offers this" : "Hidden from customers"}</b>
              <br />
              <span className="sm">Turn it off when you’re not doing it.</span>
            </span>
            <Switch on={on} label="Footfall offers this" onChange={setOn} />
          </div>
        </div>
      )}
    </Sheet>
  );
}

export default function ServicesPage() {
  const { business } = useBusiness();
  const [rows, setRows] = useState<Service[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [find, setFind] = useState("");
  const [open, setOpen] = useState<Service | "new" | null>(null);
  const can = business?.role !== "staff";
  const id = business?.id;

  const load = useCallback(() => {
    if (!id) return;
    setFailed(false);
    api<Service[]>(`businesses/${id}/services`)
      .then((r) => setRows(r.filter((s) => s.name !== BLOCKED)))
      .catch(() => setFailed(true));
  }, [id]);
  useEffect(load, [load]);

  const all = rows ?? [];
  const categories = [...new Set(all.map((r) => r.category).filter(Boolean))] as string[];
  const s = find.trim().toLowerCase();
  const shown = all.filter((r) => !s || `${r.name} ${r.category ?? ""}`.toLowerCase().includes(s));
  const groups = [...new Set(shown.map((r) => r.category ?? ""))].sort((a, b) => (a === "" ? 1 : b === "" ? -1 : a.localeCompare(b)));
  const bookable = all.filter((r) => r.is_active && r.item_type === "service");
  const example = bookable.find((r) => r.price_minor > 0) ?? bookable[0];

  return (
    <>
      <Hero
        title="Services and prices"
        sub="Footfall quotes these, and only these. It never makes up a price."
        actions={
          <>
            {all.length > 10 && <input className="field" type="search" placeholder="Find one" aria-label="Find a service" value={find} onChange={(e) => setFind(e.target.value)} />}
            {can && all.length > 0 && (
              <button type="button" className="btn" onClick={() => setOpen("new")}>
                Add
              </button>
            )}
          </>
        }
      />
      {failed && !rows ? (
        <Trouble text="We couldn’t load your list. Check your internet and try again." onRetry={load} />
      ) : !rows ? (
        <Loading rows={5} />
      ) : all.length === 0 ? (
        <div className="cv pad" style={{ maxWidth: 620 }}>
          <h2>Nothing on your list yet</h2>
          <p className="m" style={{ margin: "6px 0 18px" }}>Add what you do, the price, and how long it takes. Until then Footfall can’t quote or book anything.</p>
          {can && (
            <button type="button" className="btn" onClick={() => setOpen("new")}>
              Add the first one
            </button>
          )}
        </div>
      ) : (
        <div className="two2">
          <div className="stack">
            {shown.length === 0 && <div className="cv pad m">Nothing by that name.</div>}
            {groups.map((g) => (
              <div key={g || "_"} className="cv rows">
                {(g || groups.length > 1) && (
                  <div style={{ minHeight: 50 }}>
                    <h2>{g || "Everything else"}</h2>
                  </div>
                )}
                {shown
                  .filter((r) => (r.category ?? "") === g)
                  .map((r) => {
                    const sub = [r.item_type === "product" ? "Product" : `${r.duration_minutes} minutes`, r.rebook_days ? `invited back after ${r.rebook_days} days` : ""].filter(Boolean).join(", ");
                    const inner = (
                      <>
                        <span className={`grow ${r.is_active ? "" : "m"}`}>
                          <b>{r.name}</b>
                          <br />
                          <span className="sm">{sub}</span>
                        </span>
                        {!r.is_active && <span className="tag">Off</span>}
                        <b className="n">{money(r.price_minor)}</b>
                      </>
                    );
                    return can ? (
                      <button key={r.id} type="button" onClick={() => setOpen(r)}>
                        {inner}
                      </button>
                    ) : (
                      <div key={r.id}>{inner}</div>
                    );
                  })}
              </div>
            ))}
          </div>
          {example && (
            <div className="stack">
              <Talk name={example.name} minor={example.price_minor} minutes={example.duration_minutes} />
              <p className="sm" style={{ padding: "0 4px" }}>
                An example with your own price. The exact words change with each customer.
              </p>
            </div>
          )}
        </div>
      )}
      {open && id && <ServiceSheet businessId={id} row={open === "new" ? null : open} categories={categories} onClose={() => setOpen(null)} onDone={load} />}
    </>
  );
}
