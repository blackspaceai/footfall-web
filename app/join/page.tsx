"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AuthShell } from "@/app/login/auth-shell";
import { Oops } from "@/app/bx/kit";

const KINDS: [string, string][] = [
  ["clinic", "Clinic or dentist"],
  ["salon", "Salon or spa"],
  ["gym", "Gym or studio"],
  ["other", "Something else"],
];

const FAILED = "We couldn’t send that. Try again in a minute.";

export default function JoinPage() {
  const [name, setName] = useState("");
  const [business, setBusiness] = useState("");
  const [phone, setPhone] = useState("");
  const [category, setCategory] = useState("");
  const [city, setCity] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  // The home page passes on the business name typed there.
  useEffect(() => {
    const typed = new URLSearchParams(window.location.search).get("business");
    if (typed) setBusiness(typed.slice(0, 160));
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !business.trim()) return setErr("Fill in your name and your business name.");
    const digits = phone.replace(/\D/g, "").length;
    if (digits < 10 || digits > 15) return setErr("That WhatsApp number doesn’t look right. Check it.");
    setBusy(true);
    setErr(null);
    try {
      const resp = await fetch("/api/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          business_name: business.trim(),
          whatsapp_phone: phone.trim(),
          category,
          city: city.trim() || null,
          source: "landing",
        }),
      });
      if (resp.ok) {
        setDone(true);
        window.scrollTo(0, 0);
      } else setErr(FAILED);
    } catch {
      setErr("We couldn’t send that. Check your internet and try again.");
    } finally {
      setBusy(false);
    }
  }

  if (done)
    return (
      <AuthShell
        title="We have your details"
        sub={`We’ll message you on WhatsApp within a day to set up Footfall for ${business.trim()}. Nothing to install.`}
      >
        <Link href="/" className="btn wide">
          Back to the home page
        </Link>
      </AuthShell>
    );

  return (
    <AuthShell
      tall
      title="Start free"
      sub="Footfall answers your customers on WhatsApp and books them in. 14 days free, no card. We set it up for you."
    >
      <form onSubmit={submit} className="stack">
        <input className="field" autoComplete="name" placeholder="Your name" aria-label="Your name" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} required />
        <input
          className="field"
          autoComplete="organization"
          placeholder="Business name"
          aria-label="Business name"
          value={business}
          onChange={(e) => setBusiness(e.target.value)}
          maxLength={160}
          required
        />
        <input
          className="field"
          type="tel"
          autoComplete="tel"
          placeholder="WhatsApp number"
          aria-label="WhatsApp number"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          maxLength={20}
          required
        />
        <select className="field" aria-label="Kind of business" value={category} onChange={(e) => setCategory(e.target.value)} style={category ? undefined : { color: "var(--f)" }} required>
          <option value="" disabled>
            Kind of business
          </option>
          {KINDS.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <input className="field" autoComplete="address-level2" placeholder="City (you can skip this)" aria-label="City, optional" value={city} onChange={(e) => setCity(e.target.value)} maxLength={80} />
        {err && <Oops style={{ margin: 0 }}>{err}</Oops>}
        <button className="btn wide" disabled={busy}>
          {busy ? "One moment…" : "Set it up for me"}
        </button>
      </form>
      <div className="row under">
        <span>
          <span className="m">Already have an account?</span>{" "}
          <Link href="/login" className="lk">
            Sign in
          </Link>
        </span>
      </div>
    </AuthShell>
  );
}
