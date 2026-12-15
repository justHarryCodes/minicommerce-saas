import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifySession } from "@/lib/auth";
import { queryOne } from "@/lib/db";
import { NG_STATES } from "@/lib/nigeria";
import { getStoreLocation, saveStoreLocation } from "@/lib/store-location";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ storeId: string }> };

async function ownStore(storeId: string) {
  const user = await verifySession();
  if (!user) return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  const store = await queryOne<{ id: string }>("SELECT id FROM stores WHERE id = $1 AND owner_id = $2", [storeId, user.firebaseUid]);
  if (!store) return { error: NextResponse.json({ error: "Not found" }, { status: 404 }) };
  return { store };
}

// GET: the store's location (a "guess" until the vendor confirms it)
export async function GET(_req: NextRequest, { params }: Ctx) {
  const r = await ownStore((await params).storeId);
  if (r.error) return r.error;
  return NextResponse.json({ location: await getStoreLocation(r.store.id) });
}

const State = z.enum(NG_STATES as unknown as [string, ...string[]]);
const Schema = z
  .object({
    state: State,
    area: z.string().trim().min(2, "Add your area or city").max(80),
    lat: z.number().min(4).max(14).nullable(), // Nigeria's bounding box
    lng: z.number().min(2.5).max(15).nullable(),
    reach: z.enum(["area", "state", "states", "nationwide"]),
    states: z.array(State).max(37).default([]),
  })
  .refine((v) => (v.lat == null) === (v.lng == null), { message: "Set the map pin again", path: ["lat"] })
  .refine((v) => v.reach !== "states" || v.states.length > 0, { message: "Pick the states you deliver to", path: ["states"] });

// PUT: the vendor confirms or changes it
export async function PUT(req: NextRequest, { params }: Ctx) {
  const r = await ownStore((await params).storeId);
  if (r.error) return r.error;
  const parsed = Schema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    const f = parsed.error.flatten();
    return NextResponse.json({ error: Object.values(f.fieldErrors).flat()[0] ?? f.formErrors[0] ?? "Invalid location" }, { status: 422 });
  }
  await saveStoreLocation(r.store.id, parsed.data as Parameters<typeof saveStoreLocation>[1]);
  return NextResponse.json({ location: await getStoreLocation(r.store.id) });
}
