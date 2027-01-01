"use client";

/* One set of shop details for Footfall and Orbit: what this shop shares, and
   the shops in Orbit it could be. */

import { useCallback, useEffect, useState } from "react";
import type { OtherShop, ShopFacts } from "@/app/bx/shop";
import { api } from "./api";

export type Shop = {
  business_id: string;
  facts: ShopFacts;
  link: { workspace_id: string; workspace_name: string; waiting: boolean } | null;
  not_same_as: string[];
};
type OrbitShop = { workspace_id: string; workspace_name: string; facts: ShopFacts; hours_note: string | null; link: unknown };

/** Their shops in Orbit that aren't shared with any Footfall shop yet. */
export async function orbitShops(): Promise<OtherShop[]> {
  const { shops } = (await fetch("/api/orbit/shops")
    .then((r) => (r.ok ? r.json() : { shops: null }))
    .catch(() => ({ shops: null }))) as { shops: OrbitShop[] | null };
  return (shops ?? []).filter((s) => !s.link).map((s) => ({ id: s.workspace_id, name: s.workspace_name, facts: s.facts, hoursNote: s.hours_note }));
}

const post = (id: string, path: string, body: unknown) => api<Shop>(`businesses/${id}/shop/${path}`, { method: "POST", body: JSON.stringify(body) });
export const sameShop = (id: string, other: string, facts: ShopFacts) => post(id, "link", { workspace_id: other, facts });

/** `owner`: only they can share it, so only they are asked about Orbit. */
export function useShop(id: string | undefined, owner: boolean) {
  const [shop, setShop] = useState<Shop | null>(null);
  const [failed, setFailed] = useState(false);
  const [others, setOthers] = useState<OtherShop[]>([]);

  const load = useCallback(() => {
    if (!id) return;
    setFailed(false);
    api<Shop>(`businesses/${id}/shop`)
      .then((s) => {
        setShop(s);
        if (owner && !s.link) orbitShops().then(setOthers);
      })
      .catch(() => setFailed(true));
  }, [id, owner]);
  useEffect(() => {
    setShop(null);
    setOthers([]);
    load();
  }, [load]);

  return {
    shop,
    failed,
    load,
    others,
    same: async (other: OtherShop, facts: ShopFacts) => setShop(await sameShop(id!, other.id, facts)),
    different: async (list: OtherShop[]) => {
      let last: Shop | null = null;
      for (const o of list) last = await post(id!, "different", { workspace_id: o.id });
      if (last) setShop(last);
    },
    stop: async () => {
      setShop(await api<Shop>(`businesses/${id}/shop/link`, { method: "DELETE" }));
      orbitShops().then(setOthers);
    },
  };
}
