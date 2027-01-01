"use client";

/* The shop itself, shared by every product: what it has, who can sign in, its
   details, and how the app looks. */

import { useCallback, useEffect, useRef, useState } from "react";
import { DEFAULT_ACCENT, Hero, Ic, JOB, Mark, NAME, Seg, Sheet, Swatches, useSay } from "@/app/bx/kit";
import { SHOP_KINDS, SameShop, SharedWith, hoursWords, kindWords } from "@/app/bx/shop";
import { api, ApiError, type Business, type Me } from "@/lib/api";
import { useBusiness } from "@/lib/business-context";
import { type Shop, useShop } from "@/lib/shop";
import { orbitPage, useSummary } from "@/lib/summary";
import { phone } from "../day";
import { FindListing, type Listing, useSearchId } from "../google-listing";

type Role = "manager" | "staff";
type Member = { id: string; phone: string | null; role: Role; status: string };
type Request = { id: string; requester_phone: string | null; message: string | null; created_at: string };

const PLAN: Record<string, string> = { trial: "Free trial" };
const DOES: Record<Role, string> = { staff: "Bookings, messages and customers", manager: "Also services, prices, team and results" };

/** A phone photo is 4000 pixels and 6 MB; the background needs neither. */
async function shrink(file: File): Promise<Blob> {
  const img = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => {
    throw new Error("We couldn’t open that picture. Try a JPEG or PNG.");
  });
  const k = Math.min(1, 2000 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * k);
  c.height = Math.round(img.height * k);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("We couldn’t read that picture."))), "image/jpeg", 0.85));
}

function Look({ business, refresh }: { business: Business; refresh: () => void }) {
  const say = useSay();
  const file = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  async function run(fn: () => Promise<unknown>, done?: string) {
    setBusy(true);
    try {
      await fn();
      refresh();
      if (done) say(done);
    } catch (e) {
      say((e as Error).message, { bad: true });
    }
    setBusy(false);
  }
  async function upload(f: File) {
    const body = new FormData();
    body.append("file", await shrink(f), "photo.jpg");
    await api(`businesses/${business.id}/photo`, { method: "PUT", body });
  }
  return (
    <section className="cv pad">
      <h2>How your app looks</h2>
      <p className="m" style={{ margin: "6px 0 16px" }}>
        Your own photo behind every page, and your colour. Only your team sees it.
      </p>
      <div className="look">
        {business.photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={business.photo} alt="Your photo" />
        ) : (
          <span className="none">
            <Ic name="photo" size={26} />
          </span>
        )}
        <div className="ac">
          <button type="button" className="btn s" disabled={busy} onClick={() => file.current?.click()}>
            {busy ? "One moment…" : business.photo ? "Change photo" : "Add a photo"}
          </button>
          {business.photo && (
            <button type="button" className="btn o s" disabled={busy} onClick={() => run(() => api(`businesses/${business.id}/photo`, { method: "DELETE" }), "Photo removed.")}>
              Remove
            </button>
          )}
        </div>
        <input
          ref={file}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) run(() => upload(f), "That’s your photo behind the app now.");
          }}
        />
      </div>
      <span className="lab">Colour</span>
      <Swatches value={business.accent ?? DEFAULT_ACCENT} onPick={(accent) => run(() => api(`businesses/${business.id}`, { method: "PATCH", body: JSON.stringify({ accent }) }))} />
    </section>
  );
}

function InviteSheet({ businessId, onClose, onDone }: { businessId: string; onClose: () => void; onDone: () => void }) {
  const say = useSay();
  const [tel, setTel] = useState("");
  const [role, setRole] = useState<Role>("staff");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function invite() {
    setBusy(true);
    setErr(null);
    try {
      const m = await api<Member>(`businesses/${businessId}/members`, { method: "POST", body: JSON.stringify({ phone: tel, role }) });
      onDone();
      onClose();
      say(m.status === "active" ? "They can open your shop now." : "Added. Ask them to sign up and confirm this number.");
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <Sheet
      title="Let someone in"
      onClose={onClose}
      foot={
        <>
          {err && <p className="msg wide">{err}</p>}
          <button type="button" className="btn" disabled={busy || tel.replace(/\D/g, "").length < 10} onClick={invite}>
            {busy ? "Adding…" : "Add them"}
          </button>
        </>
      }
    >
      <p className="m">They use their own login, so you never share yours. They sign up at getfootfall.com, confirm this number, and your shop opens.</p>
      <label className="lab" htmlFor="iv-tel">
        Their mobile number
      </label>
      <input id="iv-tel" className="field" type="tel" value={tel} onChange={(e) => setTel(e.target.value)} />
      <span className="lab">What they can do</span>
      <Seg
        label="What they can do"
        value={role}
        options={[
          ["staff", "Team"],
          ["manager", "Manager"],
        ]}
        onChange={setRole}
      />
      <p className="sm" style={{ marginTop: 10 }}>
        {DOES[role]}.
      </p>
    </Sheet>
  );
}

function MemberSheet({ m, onClose, onDone }: { m: Member; onClose: () => void; onDone: () => void }) {
  const say = useSay();
  const [role, setRole] = useState<Role>(m.role);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function run(fn: () => Promise<unknown>, done: string) {
    setBusy(true);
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
  return (
    <Sheet
      title={phone(m.phone)}
      onClose={onClose}
      foot={
        <>
          {err && <p className="msg wide">{err}</p>}
          <button type="button" className="btn o" disabled={busy} onClick={() => run(() => api(`members/${m.id}`, { method: "DELETE" }), "They can’t open your shop any more.")}>
            Remove
          </button>
          <button type="button" className="btn" disabled={busy || role === m.role} onClick={() => run(() => api(`members/${m.id}`, { method: "PATCH", body: JSON.stringify({ role }) }), "Saved.")}>
            Save
          </button>
        </>
      }
    >
      {m.status === "invited" && <p className="m">They haven’t signed up yet.</p>}
      <span className="lab">What they can do</span>
      <Seg
        label="What they can do"
        value={role}
        options={[
          ["staff", "Team"],
          ["manager", "Manager"],
        ]}
        onChange={setRole}
      />
      <p className="sm" style={{ marginTop: 10 }}>
        {DOES[role]}.
      </p>
    </Sheet>
  );
}

function People({ business, account }: { business: Business; account: Me | null }) {
  const say = useSay();
  const [members, setMembers] = useState<Member[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [asks, setAsks] = useState<Request[]>([]);
  const [open, setOpen] = useState<Member | "invite" | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => {
    setFailed(false);
    api<Member[]>(`businesses/${business.id}/members`).then(setMembers).catch(() => setFailed(true));
    api<Request[]>(`businesses/${business.id}/claim-requests`).then(setAsks).catch(() => {});
  }, [business.id]);
  useEffect(load, [load]);
  async function decide(r: Request, body: { approve: boolean; role?: Role }) {
    setBusy(true);
    try {
      await api(`claim-requests/${r.id}/decision`, { method: "POST", body: JSON.stringify(body) });
      load();
      say(body.approve ? "They can sign in now." : "Turned down.");
    } catch (e) {
      say((e as Error).message, { bad: true });
    }
    setBusy(false);
  }
  return (
    <section>
      <div className="cv rows">
        <div style={{ minHeight: 54 }}>
          <h2>Who can sign in</h2>
        </div>
        {asks.map((r) => (
          <div key={r.id} style={{ flexWrap: "wrap" }}>
            <span className="grow" style={{ minWidth: 200 }}>
              <b>{phone(r.requester_phone) || "Someone"} wants to join</b>
              {r.message && (
                <>
                  <br />
                  <span className="sm">“{r.message}”</span>
                </>
              )}
            </span>
            <span className="ac">
              <button type="button" className="btn o s" disabled={busy} onClick={() => decide(r, { approve: false })}>
                No
              </button>
              <button type="button" className="btn o s" disabled={busy} onClick={() => decide(r, { approve: true, role: "manager" })}>
                As manager
              </button>
              <button type="button" className="btn s" disabled={busy} onClick={() => decide(r, { approve: true, role: "staff" })}>
                As team
              </button>
            </span>
          </div>
        ))}
        <div>
          <span className="grow">
            <b>You</b>
            <span className="sm one">{account?.phone ? phone(account.phone) : "Everything"}</span>
          </span>
          <span className="tag">Owner</span>
        </div>
        {failed && !members && (
          <div>
            <span className="grow m">We couldn’t load the others.</span>
            <button type="button" className="btn o s" onClick={load}>
              Try again
            </button>
          </div>
        )}
        {(members ?? []).map((m) => (
          <button key={m.id} type="button" onClick={() => setOpen(m)}>
            <span className="grow">
              <b>{phone(m.phone) || "No number"}</b>
              <span className="sm one">{m.status === "invited" ? "Hasn’t signed up yet" : DOES[m.role]}</span>
            </span>
            <span className="tag">{m.role === "manager" ? "Manager" : "Team"}</span>
          </button>
        ))}
      </div>
      <button type="button" className="btn o wide" style={{ marginTop: 12 }} onClick={() => setOpen("invite")}>
        Let someone in
      </button>
      {open === "invite" && <InviteSheet businessId={business.id} onClose={() => setOpen(null)} onDone={load} />}
      {open && open !== "invite" && <MemberSheet m={open} onClose={() => setOpen(null)} onDone={load} />}
    </section>
  );
}

function DetailsSheet({ business, shared, onClose, onDone }: { business: Business; shared: boolean; onClose: () => void; onDone: () => void }) {
  const say = useSay();
  const [form, setForm] = useState({ name: business.name, category: business.category, address: business.address ?? "", website: business.website ?? "", about: business.about ?? "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const set = (field: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [field]: e.target.value }));
  const kind = form.category === "spa" ? "salon" : form.category;
  async function save() {
    if (!form.name.trim()) return setErr("Your shop needs a name.");
    setBusy(true);
    setErr(null);
    try {
      await api(`businesses/${business.id}`, { method: "PATCH", body: JSON.stringify(form) });
      onDone();
      onClose();
      say("Saved.");
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <Sheet
      title="Business details"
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
      <p className="m">Footfall tells customers these when they ask.{shared ? " Orbit uses them for your posts." : ""}</p>
      <label className="lab" htmlFor="bz-name">
        Name
      </label>
      <input id="bz-name" className="field" autoComplete="organization" maxLength={120} value={form.name} onChange={set("name")} />
      <span className="lab">What kind of place</span>
      <div className="chips">
        {(SHOP_KINDS.some(([k]) => k === kind) ? SHOP_KINDS : [...SHOP_KINDS, [kind, kindWords(kind)] as [string, string]]).map(([k, label]) => (
          <button key={k} type="button" className={`chip ${k === kind ? "on" : ""}`} aria-pressed={k === kind} onClick={() => setForm((f) => ({ ...f, category: k }))}>
            {label}
          </button>
        ))}
      </div>
      <label className="lab" htmlFor="bz-address">
        Address
      </label>
      <textarea id="bz-address" className="field" rows={2} maxLength={400} placeholder="Shop number, street, area and city" value={form.address} onChange={set("address")} />
      <label className="lab" htmlFor="bz-site">
        Website
      </label>
      <input id="bz-site" className="field" inputMode="url" autoCapitalize="none" maxLength={255} placeholder="yourshop.com" value={form.website} onChange={set("website")} />
      <label className="lab" htmlFor="bz-about">
        What people should know
      </label>
      <textarea id="bz-about" className="field" rows={4} maxLength={4000} placeholder="What you do, what you’re known for, parking, which floor" value={form.about} onChange={set("about")} />
    </Sheet>
  );
}

/** What the shop is, in the same words Orbit has. */
function Details({ business, shop, owner, onChange }: { business: Business; shop: Shop | null; owner: boolean; onChange: () => void }) {
  const hours = shop && (hoursWords(shop.facts.hours) ?? "Not set yet");
  const rows: [string, React.ReactNode][] = [
    ["Type", kindWords(business.category)],
    ["Address", business.address],
    ["Website", business.website?.replace(/^https?:\/\//, "")],
  ];
  return (
    <>
      <div className="ph2">
        <h2>Business details</h2>
        {owner && (
          <button type="button" className="btn o s" onClick={onChange}>
            Change
          </button>
        )}
      </div>
      {business.about && <p className="four-lines" style={{ margin: "0 0 14px", color: "#ffffffd9" }}>{business.about}</p>}
      {rows
        .filter(([, v]) => v)
        .map(([k, v]) => (
          <div key={k} className="kv">
            <span className="m">{k}</span>
            <span className="val">{v}</span>
          </div>
        ))}
      <div className="kv">
        <span className="m">Open</span>
        <span className="val">
          {hours ?? "…"}
          {business.role !== "staff" && (
            <a className="sm" href="/dashboard/team">
              <span className="ul">Change in Team and hours</span>
            </a>
          )}
        </span>
      </div>
    </>
  );
}

function ListingSheet({ business, onClose, onDone }: { business: Business; onClose: () => void; onDone: () => void }) {
  const say = useSay();
  const session = useSearchId();
  const [found, setFound] = useState<Listing | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const taken = found?.claimed && found.business_id !== business.id;
  async function run(fn: () => Promise<unknown>, done: string) {
    setBusy(true);
    setErr(null);
    try {
      await fn();
      onDone();
      onClose();
      say(done);
    } catch (e) {
      if (e instanceof ApiError && e.code === "already_claimed" && found)
        setFound({ ...found, claimed: true, business_id: (e.data.business_id as string) ?? found.business_id, business_name: (e.data.business_name as string) ?? null });
      else setErr((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <Sheet
      title="Link your Google listing"
      onClose={onClose}
      foot={
        found && !(taken && !found.business_id) ? (
          <>
            {err && <p className="msg wide">{err}</p>}
            <button type="button" className="btn o" onClick={() => setFound(null)}>
              Not this one
            </button>
            {taken ? (
              <button
                type="button"
                className="btn"
                disabled={busy}
                onClick={() =>
                  run(
                    () => api("claim-requests", { method: "POST", body: JSON.stringify({ business_id: found.business_id, kind: "dispute", message: `${business.name} says this listing is theirs.` }) }),
                    "Sent. We’ll check who runs it and call you.",
                  )
                }
              >
                It’s mine
              </button>
            ) : (
              <button type="button" className="btn" disabled={busy} onClick={() => run(() => api(`businesses/${business.id}/listing`, { method: "PUT", body: JSON.stringify({ google_place_id: found.place_id, places_session: session }) }), "Linked. Nobody else can use this listing on Footfall.")}>
                {busy ? "Linking…" : "Link it"}
              </button>
            )}
          </>
        ) : undefined
      }
    >
      {found ? (
        <>
          <div className="cv pad">
            <h2>{found.name}</h2>
            <p className="m" style={{ marginTop: 4 }}>
              {found.address}
            </p>
          </div>
          {taken && <p className="msg">{found.business_name ?? "Another shop"} on Footfall already uses this listing. If it’s yours, tell us and we’ll check.</p>}
        </>
      ) : (
        <>
          <p className="m" style={{ marginBottom: 14 }}>
            It shows customers it’s really you, and stops anyone else using your listing.
          </p>
          <FindListing session={session} onPick={setFound} placeholder={business.name} autoFocus />
        </>
      )}
    </Sheet>
  );
}

export default function BusinessPage() {
  const { business, refresh } = useBusiness();
  const { orbit } = useSummary();
  const [me, setMe] = useState<Me | null>(null);
  const [open, setOpen] = useState<"details" | "listing" | null>(null);
  const { shop, others, load, same, different, stop } = useShop(business?.id, business?.role === "owner");
  useEffect(() => {
    api<Me>("me").then(setMe).catch(() => {});
  }, []);
  if (!business) return null;
  const owner = business.role === "owner";
  const asked = others.filter((o) => !shop?.not_same_as.includes(o.id));
  const shared = {
    here: "footfall" as const,
    onSame: async (...args: Parameters<typeof same>) => {
      await same(...args);
      refresh();
    },
    onDifferent: different,
  };
  const google = business.google_place_id ? { verified: "Linked and confirmed", pending_review: "Linked. We’re checking it’s yours", unverified: "Linked" }[business.verification_status] : me?.places_available ? "Not linked yet" : "Not linked";

  return (
    <>
      <Hero title={business.name} sub={business.address ?? kindWords(business.category)} />
      <div className="two2">
        <div className="stack">
          <section className="cv rows">
            <div style={{ minHeight: 54 }}>
              <h2>What you have</h2>
            </div>
            <div>
              <span className="mk">
                <Mark of="footfall" size={24} />
              </span>
              <span className="grow">
                <b>{NAME.footfall}</b>
                <span className="sm">{JOB.footfall}</span>
              </span>
              {owner && PLAN[business.plan] && <span className="tag">{PLAN[business.plan]}</span>}
            </div>
            {orbit.active && (
              <a href={orbitPage(orbit, "/create")} className="lrow">
                <span className="mk">
                  <Mark of="orbit" size={24} />
                </span>
                <span className="grow">
                  <b>{NAME.orbit}</b>
                  <span className="sm">{JOB.orbit}</span>
                </span>
                <Ic name="next" size={18} />
              </a>
            )}
            {owner && orbit.on && orbit.known && !orbit.active && (
              <a href="/dashboard/add" className="lrow">
                <span className="mk">
                  <Mark of="orbit" size={24} />
                </span>
                <span className="grow">
                  <b>Add {NAME.orbit}</b>
                  <span className="sm">{JOB.orbit}</span>
                </span>
                <Ic name="plus" size={18} />
              </a>
            )}
          </section>
          {owner && shop && !shop.link && asked.length > 0 && <SameShop {...shared} mine={shop.facts} others={asked} />}
          <section className="cv pad">
            <Details business={business} shop={shop} owner={owner} onChange={() => setOpen("details")} />
            {shop?.link && <SharedWith there="orbit" name={shop.link.workspace_name} waiting={shop.link.waiting} onStop={owner ? stop : undefined} />}
            {owner && shop && !shop.link && others.length > 0 && !asked.length && <SameShop {...shared} quiet mine={shop.facts} others={others} />}
          </section>
          {owner ? (
            <section className="cv rows">
              {business.google_place_id || !me?.places_available ? (
                <div>
                  <span className="grow">
                    <b>Google listing</b>
                    <span className="sm one">{google}</span>
                  </span>
                </div>
              ) : (
                <button type="button" onClick={() => setOpen("listing")}>
                  <span className="grow">
                    <b>Google listing</b>
                    <span className="sm one">{google}</span>
                  </span>
                  <Ic name="next" size={18} />
                </button>
              )}
            </section>
          ) : (
            <section className="cv pad m">Only the owner can change the shop’s details, look and who can sign in.</section>
          )}
        </div>
        {owner && (
          <div className="stack">
            <People business={business} account={me} />
            <Look business={business} refresh={refresh} />
          </div>
        )}
      </div>
      {open === "details" && (
        <DetailsSheet
          business={business}
          shared={!!shop?.link}
          onClose={() => setOpen(null)}
          onDone={() => {
            refresh();
            load();
          }}
        />
      )}
      {open === "listing" && <ListingSheet business={business} onClose={() => setOpen(null)} onDone={refresh} />}
    </>
  );
}
