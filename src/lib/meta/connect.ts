// Connecting a vendor's WhatsApp number to their Duka store. Shared by the
// "Connect WhatsApp" popup (dashboard) and Meta's hosted signup link
// (/api/meta/es-callback).

import { createHmac, randomInt, timingSafeEqual } from "crypto";
import { query } from "@/lib/db";
import { isBusinessAppOnboarding, metaAppId, metaAppSecret } from "./config";
import { encryptToken } from "./crypto";
import { ensureSocialTables } from "./db";
import { graph } from "./graph";

export async function saveConnection(
  storeId: string,
  c: { phoneNumberId: string; wabaId: string | null; businessId?: string | null; tokenEnc: string | null; source: "oauth" | "env_test"; name?: string; phone?: string; lastError?: string | null },
): Promise<void> {
  await ensureSocialTables();
  // A number can only feed one store
  await query(`DELETE FROM social_connections WHERE channel = 'whatsapp' AND external_id = $1 AND store_id <> $2`, [c.phoneNumberId, storeId]);
  await query(
    `INSERT INTO social_connections (store_id, channel, status, external_id, account_id, business_id, display_name, display_phone, token_enc, token_source, last_error)
     VALUES ($1, 'whatsapp', 'active', $2, $3, $9, $4, $5, $6, $7, $8)
     ON CONFLICT (store_id, channel) DO UPDATE SET status = 'active', external_id = EXCLUDED.external_id, account_id = EXCLUDED.account_id,
       business_id = COALESCE(EXCLUDED.business_id, social_connections.business_id),
       display_name = EXCLUDED.display_name, display_phone = EXCLUDED.display_phone, token_enc = EXCLUDED.token_enc,
       token_source = EXCLUDED.token_source, last_error = EXCLUDED.last_error,
       catalog_id = CASE WHEN social_connections.account_id IS DISTINCT FROM EXCLUDED.account_id THEN NULL ELSE social_connections.catalog_id END,
       connected_at = NOW(), updated_at = NOW()`,
    [storeId, c.phoneNumberId, c.wabaId, c.name ?? null, c.phone ?? null, c.tokenEnc, c.source, c.lastError ?? null, c.businessId ?? null],
  );
}

export async function phoneDetails(phoneNumberId: string, token: string) {
  const r = await graph<{ display_phone_number?: string; verified_name?: string }>(phoneNumberId, { token, query: { fields: "display_phone_number,verified_name" } });
  return r.ok ? r.data : {};
}

/** Signup code -> business token. Redirect-based (hosted) flows must send the same redirect_uri. */
export async function exchangeCode(code: string, redirectUri?: string) {
  return graph<{ access_token?: string }>("oauth/access_token", {
    query: { client_id: metaAppId(), client_secret: metaAppSecret(), code, ...(redirectUri ? { redirect_uri: redirectUri } : {}) },
  });
}

/**
 * The hosted flow doesn't hand us the account / number IDs, so find them
 * from what the token was granted: the WhatsApp account(s), then its numbers.
 */
export async function discoverAccount(token: string): Promise<{ wabaId: string; phoneNumberId: string } | null> {
  const appToken = `${metaAppId()}|${metaAppSecret()}`;
  const dbg = await graph<{ data?: { granular_scopes?: { scope: string; target_ids?: string[] }[] } }>("debug_token", { query: { input_token: token, access_token: appToken } });
  const wabas = dbg.ok
    ? [...new Set((dbg.data.data?.granular_scopes ?? []).filter((g) => g.scope.startsWith("whatsapp_business")).flatMap((g) => g.target_ids ?? []))]
    : [];
  for (const wabaId of wabas) {
    const nums = await graph<{ data?: { id: string }[] }>(`${wabaId}/phone_numbers`, { token, query: { fields: "id" } });
    const phoneNumberId = nums.ok ? nums.data.data?.[0]?.id : undefined;
    if (phoneNumberId) return { wabaId, phoneNumberId };
  }
  return null;
}

export interface NumberState {
  status?: string; // CONNECTED once it's live on WhatsApp
  platform_type?: string; // CLOUD_API once registered, NOT_APPLICABLE before
  is_on_biz_app?: boolean; // shared with the WhatsApp Business app (coexistence)
}

/** What Meta says about the number, or null if it couldn't be read. */
export async function numberState(phoneNumberId: string, token: string): Promise<NumberState | null> {
  const r = await graph<NumberState>(phoneNumberId, { token, query: { fields: "status,platform_type" } });
  if (!r.ok) return null;
  // Asked separately: an older Graph version may not know this field
  const biz = await graph<NumberState>(phoneNumberId, { token, query: { fields: "is_on_biz_app" } });
  return { ...r.data, is_on_biz_app: biz.ok ? biz.data.is_on_biz_app : undefined };
}

/**
 * Live = shoppers can message it. A number that was never registered shows
 * as "not on WhatsApp" on wa.me links. null = unknown.
 */
export function isLive(n: NumberState | null): boolean | null {
  if (!n) return null;
  if (n.is_on_biz_app) return true;
  return n.platform_type === "CLOUD_API" && n.status === "CONNECTED";
}

/**
 * Register the number unless it's already live. Decided per number: the
 * Business-app signup also lets vendors pick a fresh number, which still
 * needs registering. Only when Meta can't be asked does the flow decide.
 */
export async function ensureRegistered(phoneNumberId: string, token: string, pin?: string): Promise<{ ok: true } | { ok: false; error: string; code?: number }> {
  const live = isLive(await numberState(phoneNumberId, token));
  if (live === true || (live === null && isBusinessAppOnboarding())) return { ok: true };
  // The PIN becomes the number's two-step verification PIN. A number that already
  // has one must be registered with that same PIN (the vendor's).
  const reg = await graph(`${phoneNumberId}/register`, { token, body: { messaging_product: "whatsapp", pin: pin ?? String(randomInt(100000, 999999)) } });
  return reg.ok ? { ok: true } : { ok: false, error: registerError(reg.code, reg.error), code: reg.code };
}

/** Meta's registration errors, in words a vendor can act on. */
export function registerError(code: number | undefined, raw: string): string {
  switch (code) {
    case 133005:
      return "This number has a two-step verification PIN. Enter that 6-digit PIN and try again, or turn the PIN off in WhatsApp Manager (Phone numbers -> your number -> Two-step verification).";
    case 133006:
      return "Meta hasn't verified this phone number yet. Finish verifying it with the code Meta sends, in WhatsApp Manager -> Phone numbers.";
    case 133008:
    case 133009:
      return "Too many wrong PIN attempts. Wait a few hours, or reset the PIN in WhatsApp Manager, then try again.";
    case 133016:
      return "Meta's limit of registration attempts for this number was reached (10 in 3 days). Try again later.";
    default:
      return raw;
  }
}

/** Link the account to our webhook, register the number, save it encrypted. */
export async function onboard(storeId: string, token: string, ids: { wabaId: string; phoneNumberId: string; businessId?: string | null }): Promise<{ ok: true } | { ok: false; error: string }> {
  const sub = await graph(`${ids.wabaId}/subscribed_apps`, { token, method: "POST" });
  if (!sub.ok) return { ok: false, error: `Couldn't link your WhatsApp account: ${sub.error}` };
  const reg = await ensureRegistered(ids.phoneNumberId, token);
  const d = await phoneDetails(ids.phoneNumberId, token);
  await saveConnection(storeId, {
    phoneNumberId: ids.phoneNumberId,
    wabaId: ids.wabaId,
    businessId: ids.businessId ?? null,
    tokenEnc: encryptToken(token),
    source: "oauth",
    name: d.verified_name,
    phone: d.display_phone_number,
    lastError: reg.ok ? null : reg.error,
  });
  return { ok: true };
}

/* ── "state" for the hosted link: which store, signed, valid 2 hours ── */

const STATE_TTL_MS = 2 * 60 * 60 * 1000;
const sign = (payload: string) => createHmac("sha256", `${metaAppSecret()}:es-state`).update(payload).digest("base64url").slice(0, 32);

export function signupState(storeId: string, now = Date.now()): string {
  const payload = `${storeId}.${now.toString(36)}`;
  return `${payload}.${sign(payload)}`;
}

export function readSignupState(state: string | null, now = Date.now()): string | null {
  const [storeId, ts, sig] = (state ?? "").split(".");
  if (!storeId || !ts || !sig) return null;
  const want = Buffer.from(sign(`${storeId}.${ts}`));
  const got = Buffer.from(sig);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  const at = parseInt(ts, 36);
  return Number.isFinite(at) && now - at < STATE_TTL_MS && at <= now + 60_000 ? storeId : null;
}
