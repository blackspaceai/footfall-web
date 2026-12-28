"use client";

import "@/app/bx/bx.css";
import "./app.css";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Av, Backdrop, Bx, Frame, Ic, Loading, Notice, type RailProduct, type Section, Sheet, Trouble, useSay } from "@/app/bx/kit";
import { AlertsProvider, useAlerts } from "@/lib/alerts";
import { api, type Me, type Role } from "@/lib/api";
import { BusinessProvider, useBusiness } from "@/lib/business-context";
import { orbitPage, orbitWaiting, SummaryProvider, useSummary } from "@/lib/summary";
import { currentSession, signOut as endSession, supabaseConfigured } from "@/lib/supabase/client";
import { AlertsSheet } from "./alerts-sheet";
import { BookingsProvider } from "./booking-sheets";
import { longDay, useShopTime } from "./day";
import { Setup } from "./setup";
import { clearThen, wantsOrbitNext } from "./then-orbit";

/* Footfall's own pages. `for`: who may open them. */
const PAGES: (Section & { for?: Role })[] = [
  { key: "bookings", label: "Bookings", href: "/dashboard/bookings" },
  { key: "inbox", label: "Messages", href: "/dashboard/inbox" },
  { key: "customers", label: "Customers", href: "/dashboard/customers" },
  { key: "services", label: "Services", href: "/dashboard/services" },
  { key: "team", label: "Team and hours", href: "/dashboard/team" },
  { key: "insights", label: "Results", href: "/dashboard/insights", for: "manager" },
  { key: "settings", label: "Settings", href: "/dashboard/settings", for: "owner" },
];
const RANK: Record<Role, number> = { staff: 1, manager: 2, owner: 3 };
const ROLE: Record<Role, string> = { owner: "Owner", manager: "Manager", staff: "Team" };
const AIRY = ["services", "team", "settings"];

function Account({ email, me, onClose, onSignOut }: { email: string; me: Me | null; onClose: () => void; onSignOut?: () => void }) {
  const { business, businesses, select } = useBusiness();
  return (
    <Sheet title="Your account" onClose={onClose}>
      <div className="row" style={{ minHeight: 60 }}>
        <Av name={email} />
        <span className="grow">
          <b className="one">{email || "…"}</b>
          <span className="sm">{business ? `${ROLE[business.role]} at ${business.name}` : ""}</span>
        </span>
      </div>
      {businesses.length > 1 && (
        <>
          <span className="lab">Your businesses</span>
          <div className="cv rows">
            {businesses.map((b) => (
              <button
                key={b.id}
                type="button"
                aria-pressed={b.id === business?.id}
                onClick={() => {
                  select(b.id);
                  onClose();
                }}
              >
                <Av name={b.name} />
                <span className="grow">
                  <b className="one">{b.name}</b>
                  <span className="sm">{b.is_live ? ROLE[b.role] : "Paused"}</span>
                </span>
                {b.id === business?.id && <Ic name="tick" weight={2.2} />}
              </button>
            ))}
          </div>
        </>
      )}
      <div className="cv rows" style={{ marginTop: 20 }}>
        {me?.is_superadmin && (
          <Link href="/dashboard/admin" className="lrow" onClick={onClose}>
            <b className="grow">BlackSpace admin</b>
            <Ic name="next" size={18} />
          </Link>
        )}
        <Link href="/dashboard/business" className="lrow" onClick={onClose}>
          <b className="grow">Business details and who can sign in</b>
          <Ic name="next" size={18} />
        </Link>
        {onSignOut && (
          <button type="button" onClick={onSignOut}>
            <b className="grow">Sign out</b>
            <Ic name="out" size={18} />
          </button>
        )}
      </div>
    </Sheet>
  );
}

/** A booking that comes in while the page is open. */
function Incoming() {
  const { incoming } = useAlerts();
  const { reload } = useSummary();
  const say = useSay();
  const router = useRouter();
  useEffect(() => {
    if (!incoming) return;
    say(incoming.body ? `${incoming.title}: ${incoming.body}` : incoming.title, { action: ["Open", () => router.push(incoming.url)] });
    reload();
  }, [incoming, say, router, reload]);
  return null;
}

function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { disablePush, unread } = useAlerts();
  const { business, loaded, error, refresh } = useBusiness();
  const { summary, orbit, reload } = useSummary();
  const { today } = useShopTime();
  const [me, setMe] = useState<Me | null>(null);
  const [email, setEmail] = useState("");
  const [panel, setPanel] = useState<"account" | "alerts" | null>(null);
  const [setup, setSetup] = useState(false);
  const [thenOrbit, setThenOrbit] = useState(false);

  useEffect(() => {
    setThenOrbit(wantsOrbitNext());
    api<Me>("me").then(setMe).catch(() => {});
    if (!supabaseConfigured) return setEmail("Local preview");
    currentSession().then((session) => {
      if (!session) router.replace("/login");
      else setEmail(session.user.email ?? "");
    });
  }, [router]);

  // No business yet: set one up, and stay there until they finish the steps.
  const admin = pathname === "/dashboard/admin";
  useEffect(() => {
    if (loaded && !business && !admin) setSetup(true);
  }, [loaded, business, admin]);

  async function signOut() {
    // A shared computer must not keep buzzing with the last owner's bookings,
    // or remember what they have.
    await disablePush().catch(() => {});
    if (supabaseConfigured) await endSession();
    for (const k of Object.keys(localStorage)) if (k.startsWith("footfall.")) localStorage.removeItem(k);
    router.replace("/login");
  }

  const role: Role = business?.role ?? "staff";
  const pages = useMemo(() => PAGES.filter((p) => !p.for || RANK[role] >= RANK[p.for]), [role]);
  const chats = summary?.chats_waiting ?? 0;
  const waiting = (summary?.needs.filter((n) => n.kind !== "chat").length ?? 0) + chats;

  if (error && !business) {
    return (
      <Bx className="alone">
        <Backdrop mood="work" />
        <Trouble text="We couldn’t load your business. Check your internet and try again." onRetry={() => window.location.reload()} />
      </Bx>
    );
  }
  if (admin) return <>{children}</>;
  if (setup) {
    return (
      <Setup
        account={email}
        orbitNext={thenOrbit ? orbitPage(orbit, "/onboarding") : null}
        onSignOut={supabaseConfigured ? signOut : undefined}
        onDone={(to) => {
          setSetup(false);
          refresh();
          router.push(to);
        }}
      />
    );
  }

  const section = pathname.split("/")[2] ?? "";
  const page = PAGES.find((p) => p.key === section);
  const at = page ? "footfall" : section === "business" || section === "add" ? "business" : "today";

  const products: RailProduct[] = [{ key: "footfall", href: "/dashboard/bookings", count: waiting }];
  if (orbit.active) products.push({ key: "orbit", href: orbitPage(orbit, "/create"), count: orbitWaiting(orbit) });

  const paused = business ? !business.is_live : false;
  const connected = summary?.business.whatsapp;
  const live = () => {
    refresh();
    reload();
  };

  const notice = !business ? null : paused ? (
    <Notice warn title="Footfall is paused." text="Messages are saved for you, and nobody gets a reply.">
      {role === "owner" && <SetLive id={business.id} live onDone={live} />}
    </Notice>
  ) : at === "footfall" && connected === false && role === "owner" && section !== "settings" ? (
    <Notice title="Connect WhatsApp to go live" text="Until then, Footfall can’t reply to customers.">
      <Link href="/dashboard/settings#whatsapp" className="btn s">
        Connect
      </Link>
    </Notice>
  ) : thenOrbit && orbit.known && !orbit.active && at === "today" ? (
    <Notice title="Next, set up Orbit" text="You picked both. Orbit makes and publishes your posts.">
      <span className="row">
        <button
          type="button"
          className="btn o s"
          onClick={() => {
            clearThen();
            setThenOrbit(false);
          }}
        >
          Not now
        </button>
        <a href={orbitPage(orbit, "/onboarding")} className="btn s" onClick={clearThen}>
          Set it up
        </a>
      </span>
    </Notice>
  ) : null;

  return (
    <Frame
      at={at}
      products={products}
      hrefs={{ today: "/dashboard", business: "/dashboard/business", add: orbit.on && orbit.known && !orbit.active ? "/dashboard/add" : undefined }}
      sections={pages.map((p) => (p.key === "inbox" ? { ...p, count: chats } : p))}
      section={section}
      shop={business?.name ?? ""}
      note={business ? longDay(today()) : ""}
      accent={business?.accent}
      photo={business?.photo}
      mood={AIRY.includes(section) ? "airy" : undefined}
      status={
        !business || connected === undefined
          ? undefined
          : paused
            ? { text: "Paused", ok: false }
            : connected
              ? { text: "Working", ok: true }
              : { text: "Not connected", ok: false, href: role === "owner" ? "/dashboard/settings#whatsapp" : undefined }
      }
      notice={notice}
      tools={
        <>
          {role === "owner" && business && connected && !paused && <SetLive id={business.id} live={false} onDone={live} />}
          <span className="row tools">
            <button type="button" className="ib bell" aria-label={unread ? `${unread} new alerts` : "Alerts"} onClick={() => setPanel("alerts")}>
              <Ic name="bell" />
              {unread > 0 && <em>{unread > 9 ? "9+" : unread}</em>}
            </button>
            <button type="button" className="me" aria-label="Your account" onClick={() => setPanel("account")}>
              <Av name={email} />
            </button>
          </span>
        </>
      }
    >
      <BookingsProvider>
        {business ? (
          <div key={business.id} style={{ display: "contents" }}>
            {children}
          </div>
        ) : (
          <div style={{ paddingTop: 24 }}>
            <Loading rows={4} />
          </div>
        )}
      </BookingsProvider>
      <Incoming />
      {panel === "alerts" && <AlertsSheet onClose={() => setPanel(null)} />}
      {panel === "account" && <Account email={email} me={me} onClose={() => setPanel(null)} onSignOut={supabaseConfigured ? signOut : undefined} />}
    </Frame>
  );
}

/** Resume, or pause. An owner who thinks Footfall is quiet while it still
    answers customers has to hear that it didn't work. */
function SetLive({ id, live, onDone }: { id: string; live: boolean; onDone: () => void }) {
  const say = useSay();
  const [busy, setBusy] = useState(false);
  async function set() {
    setBusy(true);
    try {
      await api(`businesses/${id}`, { method: "PATCH", body: JSON.stringify({ is_live: live }) });
      say(live ? "Footfall is answering again." : "Paused. Nobody gets a reply until you resume.");
    } catch {
      say(live ? "That didn’t work, so Footfall is still paused. Try again." : "That didn’t work, so Footfall is still answering. Try again.", { bad: true });
    }
    onDone();
    setBusy(false);
  }
  return (
    <button type="button" className={`btn s ${live ? "" : "o ow"}`} disabled={busy} onClick={set}>
      {live ? "Resume" : "Pause"}
    </button>
  );
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <BusinessProvider>
      <SummaryProvider>
        <AlertsProvider>
          <Shell>{children}</Shell>
        </AlertsProvider>
      </SummaryProvider>
    </BusinessProvider>
  );
}
