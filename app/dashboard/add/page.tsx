"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Hero, JOB, Loading, Mark, NAME } from "@/app/bx/kit";
import { orbitPage, useSummary } from "@/lib/summary";

const WHAT = ["Makes posts for festivals and your own days, in your colours", "Writes the caption and shows you first", "Publishes to Instagram once you say yes"];

export default function AddPage() {
  const { orbit } = useSummary();
  const router = useRouter();
  // Nothing to add until the one login is on.
  const nothing = !!orbit.asked && !orbit.on;
  useEffect(() => {
    if (nothing) router.replace("/dashboard");
  }, [nothing, router]);
  if (!orbit.on) return <Loading rows={3} />;
  return (
    <>
      <Hero title="Add a product" sub="Same login, same place. It joins the menu on the left." />
      <article className="cv pad" style={{ maxWidth: 620 }}>
        <div className="row" style={{ marginBottom: 16 }}>
          <span className="mk">
            <Mark of="orbit" size={24} />
          </span>
          <span className="grow">
            <h2>{NAME.orbit}</h2>
            <span className="m">{JOB.orbit}</span>
          </span>
        </div>
        {WHAT.map((w) => (
          <div key={w} className="li">
            {w}
          </div>
        ))}
        <div className="ac" style={{ marginTop: 18 }}>
          <a className="btn" href={orbitPage(orbit, orbit.active ? "/create" : "/onboarding")}>
            {orbit.active ? "Open Orbit" : "Set up Orbit"}
          </a>
          <a className="btn o" href={`${orbit.url}/pricing`}>
            See prices
          </a>
        </div>
      </article>
    </>
  );
}
