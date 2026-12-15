import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/db";
import { getOrSet } from "@/lib/redis";
import { checkRateLimit } from "@/lib/rate-limit";
import { mobileStoreLogo } from "@/lib/cloudinary-transform";
import { isOpenAt, parseHours } from "@/lib/hours";
import { ensureStoreLocation } from "@/lib/store-location";

export const dynamic = "force-dynamic";

export interface StoreBag {
  slug: string;
  name: string;
  logo: string | null;
  /** The store's own accent colour, from its storefront settings */
  accent: string;
  free_delivery_threshold: number | null;
  minimum_order: number | null;
  pickup: boolean;
  /** null when the store has no opening hours set */
  open_now: boolean | null;
  place: string | null;
}

const HEX = /^#[0-9a-f]{6}$/i;

// GET /api/mobile/discover/bags?stores=slug1,slug2
// What the app needs to show each store's part of the cart as that store's
// own bag: colour, free-delivery goal, minimum order, open or closed.
export async function GET(req: NextRequest) {
  const limited = await checkRateLimit(req, { key: "rl:bags", max: 120, window: 600 });
  if (limited) return limited;
  const slugs = [...new Set((req.nextUrl.searchParams.get("stores") ?? "").split(",").map((s) => s.trim()).filter((s) => /^[a-z0-9-]{1,80}$/i.test(s)))].slice(0, 30);
  if (!slugs.length) return NextResponse.json({ bags: [] });

  try {
    await ensureStoreLocation();
    const rows = await getOrSet(
      `mobile:bags:v1:${[...slugs].sort().join(",")}`,
      () =>
        query<{
          slug: string; name: string; logo_url: string | null; storefront_accent_color: string | null;
          free_delivery_threshold: string | null; minimum_order: string | null; pickup_enabled: boolean | null;
          opening_hours: unknown; location_area: string | null; location_state: string | null;
        }>(
          `SELECT slug, name, logo_url, storefront_accent_color, free_delivery_threshold, minimum_order, pickup_enabled,
                  opening_hours, location_area, location_state
             FROM stores WHERE slug = ANY($1::text[]) AND is_active = true`,
          [slugs],
        ),
      120,
    );
    const now = new Date();
    const bags: StoreBag[] = (rows ?? []).map((r) => {
      const hours = parseHours(r.opening_hours);
      const num = (v: string | null) => (v == null ? null : Number(v) > 0 ? Number(v) : null);
      return {
        slug: r.slug,
        name: r.name,
        logo: mobileStoreLogo(r.logo_url),
        accent: r.storefront_accent_color && HEX.test(r.storefront_accent_color) ? r.storefront_accent_color : "#F97316",
        free_delivery_threshold: num(r.free_delivery_threshold),
        minimum_order: num(r.minimum_order),
        pickup: !!r.pickup_enabled,
        open_now: hours ? isOpenAt(hours, now) : null,
        place: r.location_area?.trim() || (r.location_state === "FCT" ? "Abuja" : r.location_state) || null,
      };
    });
    return NextResponse.json({ bags });
  } catch (e) {
    console.error("[bags] failed", e);
    return NextResponse.json({ error: "Couldn't load" }, { status: 500 });
  }
}
