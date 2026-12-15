import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyAdminSession, type AdminUser } from "@/lib/admin-auth";
import { customisePlacement, ensureBannerTable, PLACEMENT_IDS, type BannerPlacement } from "@/lib/banners";
import { queryOne } from "@/lib/db";
import { APP_SCREEN_IDS } from "@/lib/banners-shared";

/** Banners are the marketplace's shop window: super admins only. */
export async function requireSuperAdmin(): Promise<AdminUser | NextResponse> {
  const admin = await verifyAdminSession();
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (admin.role !== "super_admin") return NextResponse.json({ error: "Only a super admin can change banners" }, { status: 403 });
  return admin;
}

export const PlacementSchema = z.enum(PLACEMENT_IDS as [BannerPlacement, ...BannerPlacement[]]);

const httpsUrl = z.string().trim().url().max(500).refine((u) => /^https:\/\//i.test(u), "Use an https:// link");

export const BannerSchema = z
  .object({
    placement: PlacementSchema,
    badge: z.string().trim().max(24).nullish(),
    title: z.string().trim().max(60).nullish(),
    subtitle: z.string().trim().max(110).nullish(),
    cta_label: z.string().trim().max(24).nullish(),
    image_url: z.string().trim().max(500).nullish(),
    bg_color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Pick a colour"),
    text_tone: z.enum(["light", "dark"]),
    link_type: z.enum(["none", "category", "store", "product", "url", "app"]),
    link_value: z.string().trim().max(500).nullish(),
    is_active: z.boolean(),
    starts_at: z.string().datetime().nullish(),
    ends_at: z.string().datetime().nullish(),
  })
  .superRefine((b, ctx) => {
    if (!b.image_url && !b.title) ctx.addIssue({ code: "custom", path: ["title"], message: "Add a title or an image" });
    if (b.image_url && !/^(https:\/\/|\/banners\/)/.test(b.image_url)) ctx.addIssue({ code: "custom", path: ["image_url"], message: "Upload the image again" });
    if (b.link_type !== "none" && !b.link_value) ctx.addIssue({ code: "custom", path: ["link_value"], message: "Say where the banner goes" });
    if (b.link_type === "app" && b.link_value && !(APP_SCREEN_IDS as string[]).includes(b.link_value)) ctx.addIssue({ code: "custom", path: ["link_value"], message: "Pick a screen" });
    if (b.link_type === "url" && b.link_value && !httpsUrl.safeParse(b.link_value).success) ctx.addIssue({ code: "custom", path: ["link_value"], message: "Use an https:// link" });
    if (b.link_type === "product" && b.link_value && !/^[a-z0-9-]+\/[0-9a-f-]{36}$/i.test(b.link_value)) ctx.addIssue({ code: "custom", path: ["link_value"], message: "Paste the product link from the store" });
    if (b.starts_at && b.ends_at && new Date(b.ends_at) <= new Date(b.starts_at)) ctx.addIssue({ code: "custom", path: ["ends_at"], message: "End must be after start" });
  });

export function firstError(e: z.ZodError): string {
  const f = e.flatten();
  return Object.values(f.fieldErrors).flat()[0] ?? f.formErrors[0] ?? "Invalid banner";
}

/**
 * Built-in banners have ids like "default-home_hero-hero-gadgets". Editing one
 * first copies that placement's defaults into the table, then returns the
 * real row's id.
 */
export async function resolveBannerId(id: string, by: string): Promise<string | null> {
  await ensureBannerTable();
  const m = /^default-([a-z_]+)-(.+)$/.exec(id);
  if (!m) return /^[0-9a-f-]{36}$/i.test(id) ? id : null;
  const placement = PlacementSchema.safeParse(m[1]);
  if (!placement.success) return null;
  await customisePlacement(placement.data, by);
  const row = await queryOne<{ id: string }>(
    "SELECT id FROM marketplace_banners WHERE placement = $1 AND default_key = $2 ORDER BY sort_order LIMIT 1",
    [placement.data, m[2]],
  );
  return row?.id ?? null;
}
