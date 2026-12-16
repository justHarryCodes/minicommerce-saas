import { after, NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifySession, getUserStore } from "@/lib/auth";
import { verifyAdminSession } from "@/lib/admin-auth";
import { query, queryOne } from "@/lib/db";
import { whatsappAddonActive } from "@/lib/meta/addon";
import { storeCanonicalBase } from "@/lib/seo";
import { embeddedSignupConfigId, embeddedSignupFeatureType, embeddedSignupReady, GRAPH_VERSION, hostedSignupUrl, metaAppId, testNumber, whatsappSetupStatus } from "@/lib/meta/config";

function withState(url: string, state: string): string {
  const u = new URL(url);
  u.searchParams.set("state", state);
  return u.toString();
}
import { ensureRegistered, exchangeAndFind, isLive, numberState, onboard, phoneDetails, saveConnection, signupState, subscribeApp } from "@/lib/meta/connect";
import { decryptToken } from "@/lib/meta/crypto";
import { graph } from "@/lib/meta/graph";
import { ensureSocialTables } from "@/lib/meta/db";

export const dynamic = "force-dynamic";

// Dashboard -> Channels -> WhatsApp. Owner only.
//   GET     status (what this deployment supports, the store's connection, stats)
//   POST    { action: "embedded_signup", code, wabaId, phoneNumberId }  vendor's own number
//           { action: "test_number" }   Meta's test number (Duka admins only, for trying it out)
//           { action: "register", pin? } retry setup: link the account to Duka again and
//                                        register the number if it isn't live yet
//   PATCH   { status: "active" | "paused" }
//   DELETE  disconnect

async function owner() {
  const user = await verifySession();
  if (!user) return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  const store = await getUserStore(user.firebaseUid);
  if (!store) return { error: NextResponse.json({ error: "Only the store owner can manage WhatsApp" }, { status: 403 }) };
  return { store };
}

/** Put the store's products into its WhatsApp catalog straight away (and pick up what's already there). */
function firstSync(storeId: string) {
  after(async () => {
    const { syncStoreCatalog } = await import("@/lib/meta/catalog");
    await syncStoreCatalog(storeId).catch((e) => console.error("[catalog] first sync failed:", e));
  });
}

const unavailable = () => NextResponse.json({ error: "WhatsApp selling isn't switched on yet" }, { status: 503 });

export async function GET() {
  const o = await owner();
  if ("error" in o) return o.error;
  const setup = whatsappSetupStatus();
  const admin = await verifyAdminSession().catch(() => null);
  const base = {
    available: setup.available,
    included: await whatsappAddonActive(o.store.id),
    embeddedSignup: setup.embeddedSignup
      ? { appId: metaAppId(), configId: embeddedSignupConfigId(), version: GRAPH_VERSION(), featureType: embeddedSignupFeatureType() || null }
      : null,
    // Meta's hosted signup page, tagged with this store (signed) so the callback knows whose number it is
    hostedSignup: hostedSignupUrl() ? withState(hostedSignupUrl()!, signupState(o.store.id)) : null,
    // Admins see what's missing (names only) and can try Meta's test number
    admin: admin ? { missing: setup.missing, testNumber: setup.testNumber } : null,
  };
  if (!setup.available) return NextResponse.json({ ...base, connection: null, stats: null });

  await ensureSocialTables();
  const [connection, stats] = await Promise.all([
    queryOne<{
      display_name: string | null; display_phone: string | null; status: string; token_source: string; connected_at: string; last_error: string | null;
      catalog_id: string | null; catalog_synced_at: string | null; catalog_error: string | null; catalog_items: number;
      delivery_error: string | null; delivery_error_at: string | null;
    }>(
      `SELECT display_name, display_phone, status, token_source, connected_at, last_error, catalog_id, catalog_synced_at, catalog_error,
              delivery_error, delivery_error_at,
              -- A reply Meta refused, logged with the message (also covers replies sent before delivery_error existed)
              COALESCE(delivery_error, (SELECT 'Meta refused the reply: ' || (m.body->>'error') FROM social_messages m JOIN social_conversations v ON v.id = m.conversation_id
                  WHERE v.store_id = c.store_id AND v.channel = 'whatsapp' AND m.direction = 'out' AND m.body ? 'error' AND m.created_at > NOW() - INTERVAL '3 days'
                    AND NOT EXISTS (SELECT 1 FROM social_messages ok JOIN social_conversations w ON w.id = ok.conversation_id
                      WHERE w.store_id = c.store_id AND ok.direction = 'out' AND NOT (ok.body ? 'error') AND ok.external_id IS NOT NULL AND ok.created_at > m.created_at)
                  ORDER BY m.created_at DESC LIMIT 1)) AS reply_error,
              (SELECT COUNT(*)::int FROM social_catalog_items i WHERE i.store_id = c.store_id AND i.product_id IS NOT NULL) AS catalog_items
         FROM social_connections c WHERE store_id = $1 AND channel = 'whatsapp'`,
      [o.store.id],
    ),
    queryOne<{ chats: number; carts: number; orders: number; received: number; replies: number }>(
      `SELECT (SELECT COUNT(*)::int FROM social_conversations WHERE store_id = $1 AND channel = 'whatsapp') AS chats,
              (SELECT COUNT(*)::int FROM social_messages m JOIN social_conversations v ON v.id = m.conversation_id WHERE v.store_id = $1 AND m.direction = 'in') AS received,
              (SELECT COUNT(*)::int FROM social_messages m JOIN social_conversations v ON v.id = m.conversation_id WHERE v.store_id = $1 AND m.direction = 'out' AND m.external_id IS NOT NULL) AS replies,
              (SELECT COUNT(*)::int FROM social_cart_links WHERE store_id = $1) AS carts,
              (SELECT COUNT(*)::int FROM social_cart_links WHERE store_id = $1 AND order_id IS NOT NULL) AS orders`,
      [o.store.id],
    ),
  ]);
  // Ask Meta whether shoppers can actually reach the number (null = couldn't tell)
  const check = connection?.token_source === "oauth" ? await liveCheck(o.store.id) : null;
  return NextResponse.json({ ...base, connection: connection ? { ...connection, live: check?.live ?? null, businessApp: check?.businessApp ?? false, health: check?.health ?? null } : null, stats, storeUrl: storeCanonicalBase(o.store as never) });
}

async function ownToken(storeId: string) {
  const row = await queryOne<{ external_id: string; account_id: string | null; token_enc: string | null }>(
    `SELECT external_id, account_id, token_enc FROM social_connections WHERE store_id = $1 AND channel = 'whatsapp' AND token_source = 'oauth'`,
    [storeId],
  );
  const token = row?.token_enc ? decryptToken(row.token_enc) : null;
  return row && token ? { phoneNumberId: row.external_id, wabaId: row.account_id, token } : null;
}

async function liveCheck(storeId: string) {
  const t = await ownToken(storeId);
  if (!t) return null;
  const state = await numberState(t.phoneNumberId, t.token);
  return { live: isLive(state), businessApp: state?.is_on_biz_app === true, health: await numberHealth(t.phoneNumberId, t.wabaId, t.token) };
}

/** What Meta says can block replies: display name review, account review, quality. Owner only. */
async function numberHealth(phoneNumberId: string, wabaId: string | null, token: string) {
  const [num, waba] = await Promise.all([
    graph<{ name_status?: string; quality_rating?: string; account_mode?: string; code_verification_status?: string; messaging_limit_tier?: string }>(phoneNumberId, {
      token,
      query: { fields: "name_status,quality_rating,account_mode,code_verification_status,messaging_limit_tier" },
    }),
    wabaId ? graph<{ account_review_status?: string; business_verification_status?: string }>(wabaId, { token, query: { fields: "account_review_status,business_verification_status" } }) : null,
  ]);
  return {
    ...(num.ok ? num.data : { numberError: num.error }),
    ...(waba ? (waba.ok ? waba.data : { accountError: waba.error }) : {}),
  };
}

const PostSchema = z.discriminatedUnion("action", [
  // The popup usually reports the account + number; when it doesn't, they're found from the token
  z.object({ action: z.literal("embedded_signup"), code: z.string().min(10).max(2000), wabaId: z.string().regex(/^\d{5,30}$/).optional(), phoneNumberId: z.string().regex(/^\d{5,30}$/).optional(), businessId: z.string().regex(/^\d{5,30}$/).optional(), businessApp: z.boolean().optional() }),
  z.object({ action: z.literal("test_number") }),
  z.object({ action: z.literal("register"), pin: z.string().regex(/^\d{6}$/).optional() }),
]);

export async function POST(req: NextRequest) {
  const o = await owner();
  if ("error" in o) return o.error;
  if (!whatsappSetupStatus().available) return unavailable();
  if (!(await whatsappAddonActive(o.store.id))) return NextResponse.json({ error: "The WhatsApp shop add-on isn't active for your store" }, { status: 403 });
  const parsed = PostSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  await ensureSocialTables();

  if (parsed.data.action === "test_number") {
    const t = testNumber();
    if (!t) return unavailable();
    if (!(await verifyAdminSession().catch(() => null))) return NextResponse.json({ error: "Only Duka admins can use the test number" }, { status: 403 });
    const d = await phoneDetails(t.phoneNumberId, t.token);
    await saveConnection(o.store.id, { phoneNumberId: t.phoneNumberId, wabaId: t.wabaId || null, tokenEnc: null, source: "env_test", name: d.verified_name, phone: d.display_phone_number });
    firstSync(o.store.id);
    return NextResponse.json({ ok: true });
  }

  if (parsed.data.action === "register") {
    const t = await ownToken(o.store.id);
    if (!t) return NextResponse.json({ error: "Connect your WhatsApp number first" }, { status: 404 });
    const sub = t.wabaId ? await subscribeApp(t.wabaId, t.token) : ({ ok: true } as const);
    const reg = await ensureRegistered(t.phoneNumberId, t.token, parsed.data.pin);
    const error = [sub.ok ? null : sub.error, reg.ok ? null : reg.error].filter(Boolean).join(" ") || null;
    await query(`UPDATE social_connections SET last_error = $2, updated_at = NOW() WHERE store_id = $1 AND channel = 'whatsapp'`, [o.store.id, error]);
    if (error) return NextResponse.json({ error, code: reg.ok ? undefined : reg.code }, { status: 502 });
    return NextResponse.json({ ok: true, live: isLive(await numberState(t.phoneNumberId, t.token)) });
  }

  if (!embeddedSignupReady()) return unavailable();
  const { code, wabaId, phoneNumberId, businessId, businessApp } = parsed.data;
  // The popup's code -> a business token -> the account + number, then link + register + save
  const found = await exchangeAndFind(code, { wabaId, phoneNumberId, businessId });
  if (!found.ok) return NextResponse.json({ error: found.error }, { status: 502 });
  const done = await onboard(o.store.id, found.token, { ...found, businessApp });
  if (!done.ok) return NextResponse.json({ error: done.error }, { status: 502 });
  firstSync(o.store.id);
  return NextResponse.json({ ok: true, warning: done.warning });
}

export async function PATCH(req: NextRequest) {
  const o = await owner();
  if ("error" in o) return o.error;
  const parsed = z.object({ status: z.enum(["active", "paused"]) }).safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  await ensureSocialTables();
  await query(`UPDATE social_connections SET status = $2, updated_at = NOW() WHERE store_id = $1 AND channel = 'whatsapp'`, [o.store.id, parsed.data.status]);
  return NextResponse.json({ ok: true });
}

export async function DELETE() {
  const o = await owner();
  if ("error" in o) return o.error;
  await ensureSocialTables();
  await query(`DELETE FROM social_connections WHERE store_id = $1 AND channel = 'whatsapp'`, [o.store.id]);
  return NextResponse.json({ ok: true });
}
