"use client";

import { useState } from "react";
import type { Product } from "@/types";

// Shared state for the gift themes' product grids (Scarlet, Gilded, Confetti,
// Blush): category tabs plus optional extra filters, 12 products at a time.

export interface GiftFilter {
  id: string;
  name: string;
  match: (p: Product) => boolean;
}

export function useGiftFilters(products: Product[], tabs: { id: string; name: string }[], allName: string, extra: GiftFilter[] = []) {
  const [active, setActive] = useState("all");
  const [limit, setLimit] = useState(12);
  const filters: GiftFilter[] = [
    { id: "all", name: allName, match: () => true },
    ...extra,
    ...tabs.map((t) => ({ id: t.id, name: t.name, match: (p: Product) => p.category_id === t.id })),
  ].filter((f) => f.id === "all" || products.some(f.match));
  const current = filters.find((f) => f.id === active) ?? filters[0];
  const shown = products.filter(current.match);
  return {
    filters,
    active: current.id,
    pick: (id: string) => {
      setActive(id);
      setLimit(12);
    },
    visible: shown.slice(0, limit),
    more: Math.max(0, shown.length - limit),
    showMore: () => setLimit((n) => n + 12),
  };
}
