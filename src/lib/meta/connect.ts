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

export type SignupIds = { wabaId?: string | null; phoneNumberId?: string | null; businessId?: string | null };
export type FoundAccount = { ok: true; wabaId: string; phoneNumberId: string; businessId: string | null } | { ok: false; error: string };

export const NO_ACCOUNT_SHARED =
  "Meta didn't share a WhatsApp Business account with Duka. Tap Connect WhatsApp again and, when Facebook asks which accounts Duka can use, tick your WhatsApp Business account.";
export const NO_NUMBER_YET =
  "Your WhatsApp Business account is set up, but it has no phone number yet. Tap Connect WhatsApp again and add your number on the phone number step (Meta sends it a code), or add it in WhatsApp Manager -> Phone numbers, then connect again.";

/**
 * Which WhatsApp account and number to connect. Starts from what Meta's popup
 * reported (it may report the account but no number, e.g. a freshly created
 * account), then fills the gaps from what the token was granted: the
 * WhatsApp accounts, and the businesses that own them. The hosted flow
 * reports nothing, so it relies on the token alone.
 */
const metaId = (v: string | null | undefined) => (v && /^\d{5,30}$/.test(v) ? v : null);

export async function findAccount(token: string, given: SignupIds = {}): Promise<FoundAccount> {
  // Only Meta's numeric IDs: they go into Graph paths
  const hint = { wabaId: metaId(given.wabaId), phoneNumberId: metaId(given.phoneNumberId), businessId: metaId(given.businessId) };
  const businessId = hint.businessId;
  if (hint.wabaId && hint.phoneNumberId) return { ok: true, wabaId: hint.wabaId, phoneNumberId: hint.phoneNumberId, businessId };

  const appToken = `${metaAppId()}|${metaAppSecret()}`;
  const dbg = await graph<{ data?: { granular_scopes?: { scope: string; target_ids?: string[] }[] } }>("debug_token", { query: { input_token: token, access_token: appToken } });
  const scopes = dbg.ok ? dbg.data.data?.granular_scopes ?? [] : [];
  const targets = (pred: (scope: string) => boolean) => scopes.filter((g) => pred(g.scope)).flatMap((g) => g.target_ids ?? []);

  const wabas = [hint.wabaId, ...targets((sc) => sc.startsWith("whatsapp_business"))].filter((x): x is string => !!x);
  // Access to "all accounts" comes without target IDs: ask the business(es) instead
  const businesses = [...new Set([businessId, ...targets((sc) => sc === "business_management")].filter((x): x is string => !!x))];
  for (const biz of businesses) {
    for (const edge of ["owned_whatsapp_business_accounts", "client_whatsapp_business_accounts"]) {
      const r = await graph<{ data?: { id: string }[] }>(`${biz}/${edge}`, { token, query: { fields: "id" } });
      if (r.ok) wabas.push(...(r.data.data ?? []).map((w) => w.id));
    }
  }

  let numbersError: string | null = null;
  for (const wabaId of [...new Set(wabas)]) {
    const nums = await graph<{ data?: { id: string }[] }>(`${wabaId}/phone_numbers`, { token, query: { fields: "id" } });
    if (!nums.ok) {
      numbersError ??= nums.error;
      continue;
    }
    const ids = (nums.data.data ?? []).map((n) => n.id);
    const phoneNumberId = hint.phoneNumberId && ids.includes(hint.phoneNumberId) ? hint.phoneNumberId : ids[0];
    if (phoneNumberId) return { ok: true, wabaId, phoneNumberId, businessId };
  }
  if (!wabas.length) return { ok: false, error: NO_ACCOUNT_SHARED };
  if (numbersError) return { ok: false, error: `Couldn't read your WhatsApp numbers from Meta: ${numbersError}` };
  return { ok: false, error: NO_NUMBER_YET };
}

/** Code -> token -> account and number, with an error for whichever step failed. */
export async function exchangeAndFind(code: string, hint: SignupIds, redirectUri?: string): Promise<(FoundAccount & { ok: true; token: string }) | { ok: false; error: string }> {
  const tok = await exchangeCode(code, redirectUri);
  if (!tok.ok || !tok.data.access_token) {
    const why = tok.ok ? "no token came back" : tok.error;
    console.error("[whatsapp] code exchange failed:", why);
    return { ok: false, error: `Meta didn't accept the signup (${why}). Tap Connect WhatsApp and go through the steps again.` };
  }
  const found = await findAccount(tok.data.access_token, hint);
  if (!found.ok) console.error("[whatsapp] account lookup failed:", found.error);
  return found.ok ? { ...found, token: tok.data.access_token } : found;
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
export async function ensureRegistered(
  phoneNumberId: string,
  token: string,
  pin?: string,
  known?: NumberState | null,
): Promise<{ ok: true } | { ok: false; error: string; code?: number }> {
  const live = isLive(known !== undefined ? known : await numberState(phoneNumberId, token));
  if (live === true || (live === null && isBusinessAppOnboarding())) return { ok: true };
  // The PIN becomes the number's two-step verification PIN. A number that already
  // has one must be registered with that same PIN (the vendor's).
  const reg = await graph(`${phoneNumberId}/register`, { token, body: { messaging_product: "whatsapp", pin: pin ?? String(randomInt(100000, 999999)) } });
  return reg.ok ? { ok: true } : { ok: false, error: registerError(reg.code, reg.error), code: reg.code };
}

/** Meta's registration errors, in words a vendor can act on. */
export function registerError(code: number | undefined, raw: string): string {
  // Still active in WhatsApp / the WhatsApp Business app on a phone (Meta sends #100 with this wording)
  if (/registered to an existing whatsapp account/i.test(raw)) return numberOnPhoneError();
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

/**
 * A number shared with the WhatsApp Business app (coexistence): copy its
 * contacts, then its chat history, to Duka. Meta allows each once, within 24
 * hours of onboarding; after that the vendor has to connect again.
 * The data arrives as smb_app_state_sync / history webhooks.
 */
export async function syncBusinessApp(phoneNumberId: string, token: string): Promise<{ ok: true } | { ok: false; error: string }> {
  for (const syncType of ["smb_app_state_sync", "history"]) {
    const r = await graph<{ request_id?: string }>(`${phoneNumberId}/smb_app_data`, { token, body: { messaging_product: "whatsapp", sync_type: syncType } });
    if (!r.ok) return { ok: false, error: `Couldn't copy your WhatsApp Business app ${syncType === "history" ? "chats" : "contacts"} to Duka (${r.error}).` };
    console.info(`[whatsapp] ${syncType} sync requested`, r.data.request_id ?? "");
  }
  return { ok: true };
}

/** Point the WhatsApp account's webhooks (shoppers' messages) at Duka. */
export async function subscribeApp(wabaId: string, token: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const sub = await graph(`${wabaId}/subscribed_apps`, { token, method: "POST" });
  return sub.ok ? { ok: true } : { ok: false, error: `Couldn't link your WhatsApp account to Duka, so shoppers' messages won't reach your store yet (${sub.error}).` };
}

/** The number is still on a phone's WhatsApp app, so Meta won't register it for Duka. */
export function numberOnPhoneError(): string {
  const moveOnly =
    "delete the WhatsApp account for this number in the app on your phone (back up your chats first: Settings -> Account -> Delete my account), wait 3 minutes, then tap Finish setup.";
  return isBusinessAppOnboarding()
    ? "This number is still on WhatsApp on your phone, and it wasn't linked through the WhatsApp Business app, so Meta can't move it to Duka. You can keep using your phone: make sure the number is on the WhatsApp Business app (not personal WhatsApp) and the app is up to date, tap Disconnect here, then Connect WhatsApp and choose to connect your existing WhatsApp Business app. On your phone, tap Connect on the message from Facebook and confirm. Or, to use the number only through Duka, " +
        moveOnly
    : "This number is still active in WhatsApp on your phone, so Meta can't move it to Duka. To use it with Duka, " + moveOnly;
}

/** Link the account to our webhook, register the number, save it encrypted. */
export async function onboard(
  storeId: string,
  token: string,
  ids: { wabaId: string; phoneNumberId: string; businessId?: string | null; businessApp?: boolean },
): Promise<{ ok: true; warning: string | null; businessApp: boolean } | { ok: false; error: string }> {
  // A step Meta refuses is kept as the connection's error, with "Retry setup"
  // in the dashboard, rather than losing the whole connection
  const sub = await subscribeApp(ids.wabaId, token);
  const state = await numberState(ids.phoneNumberId, token);
  // Shared with the WhatsApp Business app: already registered, never register again
  const businessApp = state?.is_on_biz_app === true || (!!ids.businessApp && state?.is_on_biz_app !== false);
  const reg = businessApp ? ({ ok: true } as const) : await ensureRegistered(ids.phoneNumberId, token, undefined, state);
  const sync = businessApp ? await syncBusinessApp(ids.phoneNumberId, token) : ({ ok: true } as const);
  const d = await phoneDetails(ids.phoneNumberId, token);
  const warning = [sub.ok ? null : sub.error, reg.ok ? null : reg.error, sync.ok ? null : sync.error].filter(Boolean).join(" ") || null;
  if (warning) console.error("[whatsapp] connected with a problem:", warning);
  try {
    await saveConnection(storeId, {
      phoneNumberId: ids.phoneNumberId,
      wabaId: ids.wabaId,
      businessId: ids.businessId ?? null,
      tokenEnc: encryptToken(token),
      source: "oauth",
      name: d.verified_name,
      phone: d.display_phone_number,
      lastError: warning,
    });
  } catch (e) {
    console.error("[whatsapp] saving the connection failed:", e);
    return { ok: false, error: "Meta connected your number, but Duka couldn't save it. Please try again in a minute." };
  }
  return { ok: true, warning, businessApp };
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
