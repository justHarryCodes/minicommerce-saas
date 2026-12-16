// WhatsApp webhook processing: every incoming message is routed to its
// store (by the business phone number it was sent to), saved once (Meta
// may deliver twice), answered by the bot, and the conversation's state saved.
//
// Numbers shared with the WhatsApp Business app (coexistence) also send:
//   smb_message_echoes   the vendor's own replies from their phone: the bot
//                        steps back in that chat for HUMAN_HOLD_MS
//   account_update       PARTNER_REMOVED when they disconnect Duka in the app
//   history / smb_app_state_sync   the one-off chat/contact copy (acknowledged)

import { query, queryOne } from "@/lib/db";
import { whatsappAddonActive } from "@/lib/meta/addon";
import { ensureSocialTables } from "./db";
import { handleMessage, type BotState, type BotStore, type Inbound } from "./bot";
import { connectionForPhoneId, deliveryFailure, markRead, recordDeliveryError, sendWhatsApp, type WaConnection } from "./whatsapp";
import { resolveRetailerIds } from "./catalog";

interface WaMessage {
  id: string;
  from: string;
  type: string;
  text?: { body?: string };
  interactive?: { type: string; button_reply?: { id: string; title: string }; list_reply?: { id: string; title: string } };
  button?: { payload?: string; text?: string };
  order?: { product_items?: { product_retailer_id: string; quantity: number | string }[] };
}

/** The bot stays quiet in a chat for this long after the vendor replies from their phone. */
export const HUMAN_HOLD_MS = 12 * 60 * 60 * 1000;

interface WaEcho {
  id: string;
  from?: string;
  to?: string;
  type?: string;
}

interface WaChangeValue {
  metadata?: { phone_number_id?: string };
  message_echoes?: WaEcho[];
  event?: string;
  waba_info?: { waba_id?: string };
  contacts?: { wa_id?: string; profile?: { name?: string } }[];
  messages?: WaMessage[];
  statuses?: { id: string; status: string; errors?: { code?: number; title?: string; message?: string; error_data?: { details?: string } }[] }[];
}

/** One WhatsApp message -> what the bot understands. */
export function parseInbound(m: WaMessage): Inbound {
  if (m.type === "text") return { kind: "text", text: m.text?.body ?? "" };
  if (m.type === "interactive") {
    const r = m.interactive?.button_reply ?? m.interactive?.list_reply;
    if (r?.id) return { kind: "reply", id: r.id, title: r.title };
  }
  if (m.type === "button" && m.button?.payload) return { kind: "reply", id: m.button.payload, title: m.button.text };
  if (m.type === "order" && m.order?.product_items?.length) {
    return { kind: "order", items: m.order.product_items.map((i) => ({ product_retailer_id: String(i.product_retailer_id), quantity: Number(i.quantity) || 1 })) };
  }
  return { kind: "other" };
}

/** Handle a whole webhook delivery. Never throws (Meta retries non-200s). */
export async function processWhatsAppWebhook(payload: unknown): Promise<{ handled: number }> {
  let handled = 0;
  const p = payload as { object?: string; entry?: { id?: string; changes?: { field?: string; value?: WaChangeValue }[] }[] };
  if (p?.object !== "whatsapp_business_account") return { handled };
  await ensureSocialTables();
  for (const entry of p.entry ?? []) {
    for (const change of entry.changes ?? []) {
      if (change.field === "smb_message_echoes" && change.value) {
        await recordEchoes(change.value).catch((e) => console.error("[whatsapp] echo failed:", e instanceof Error ? e.message : e));
        continue;
      }
      if (change.field === "account_update" && change.value) {
        await accountUpdate(change.value, entry.id).catch((e) => console.error("[whatsapp] account update failed:", e instanceof Error ? e.message : e));
        continue;
      }
      if (change.field !== "messages" || !change.value) continue;
      const v = change.value;
      const phoneId = v.metadata?.phone_number_id;
      if (!phoneId) continue;
      // Delivery reports for our replies: keep the latest failure for the dashboard
      const failed = (v.statuses ?? []).filter((s) => s.status === "failed");
      for (const s of failed) console.error("[whatsapp] delivery failed:", JSON.stringify(s.errors ?? []));
      if (failed.length) await recordDeliveryError(phoneId, deliveryFailure(failed[failed.length - 1].errors?.[0]));
      else if ((v.statuses ?? []).some((s) => s.status === "delivered" || s.status === "read")) await recordDeliveryError(phoneId, null);
      if (!v.messages?.length) continue;
      const conn = await connectionForPhoneId(phoneId).catch(() => null);
      if (!conn || conn.status !== "active") continue;
      for (const m of v.messages) {
        try {
          const name = v.contacts?.find((c) => c.wa_id === m.from)?.profile?.name ?? v.contacts?.[0]?.profile?.name ?? null;
          if (await handleOne(conn, m, name)) handled++;
        } catch (e) {
          const why = e instanceof Error ? e.message : String(e);
          console.error("[whatsapp] message failed:", why);
          await recordDeliveryError(phoneId, `Duka's bot hit an error while replying: ${why}`);
        }
      }
    }
  }
  return { handled };
}

/** The vendor's replies from the WhatsApp Business app: log them and let them talk. */
async function recordEchoes(v: WaChangeValue): Promise<void> {
  const phoneId = v.metadata?.phone_number_id;
  if (!phoneId || !v.message_echoes?.length) return;
  const conn = await connectionForPhoneId(phoneId).catch(() => null);
  if (!conn) return;
  for (const e of v.message_echoes) {
    if (!e.to || !e.id) continue;
    const until = new Date(Date.now() + HUMAN_HOLD_MS).toISOString();
    const conv = await queryOne<{ id: string }>(
      `INSERT INTO social_conversations (store_id, channel, customer_ref, state, last_outbound_at)
       VALUES ($1, 'whatsapp', $2, jsonb_build_object('humanUntil', $3::text), NOW())
       ON CONFLICT (store_id, channel, customer_ref)
       DO UPDATE SET state = social_conversations.state || jsonb_build_object('humanUntil', $3::text), last_outbound_at = NOW(), updated_at = NOW()
       RETURNING id`,
      [conn.store_id, e.to, until],
    );
    if (!conv) continue;
    await query(
      `INSERT INTO social_messages (conversation_id, direction, external_id, type, body) VALUES ($1, 'out', $2, $3, $4)
       ON CONFLICT (external_id) WHERE external_id IS NOT NULL DO NOTHING`,
      [conv.id, e.id, e.type ?? "text", JSON.stringify({ ...e, source: "business_app" })],
    );
  }
}

/** The vendor disconnected Duka (in the WhatsApp Business app, or Meta offboarded them). */
async function accountUpdate(v: WaChangeValue, entryId: string | undefined): Promise<void> {
  if (v.event !== "PARTNER_REMOVED" && v.event !== "ACCOUNT_OFFBOARDED") return;
  // PARTNER_REMOVED names the account in waba_info; its entry id can be another ID
  const wabaId = v.waba_info?.waba_id ?? (v.event === "ACCOUNT_OFFBOARDED" ? entryId : undefined);
  if (!wabaId) return;
  await query(
    `UPDATE social_connections SET status = 'error', last_error = $2, updated_at = NOW() WHERE channel = 'whatsapp' AND account_id = $1 AND token_source = 'oauth'`,
    [wabaId, "WhatsApp was disconnected from Duka (in the WhatsApp Business app or by Meta), so the bot has stopped replying. Tap Disconnect, then Connect WhatsApp to link it again."],
  );
}

async function handleOne(conn: WaConnection, m: WaMessage, name: string | null): Promise<boolean> {
  const store = await queryOne<BotStore & { is_active: boolean }>(
    `SELECT id, name, slug, custom_domain, description, phone, whatsapp, is_active FROM stores WHERE id = $1`,
    [conn.store_id],
  );
  if (!store?.is_active) return false;

  const conv = await queryOne<{ id: string; state: BotState }>(
    `INSERT INTO social_conversations (store_id, channel, customer_ref, customer_name, last_inbound_at)
     VALUES ($1, 'whatsapp', $2, $3, NOW())
     ON CONFLICT (store_id, channel, customer_ref)
     DO UPDATE SET customer_name = COALESCE(EXCLUDED.customer_name, social_conversations.customer_name), last_inbound_at = NOW(), updated_at = NOW()
     RETURNING id, state`,
    [store.id, m.from, name],
  );
  if (!conv) return false;

  // Already seen this message (Meta retried): don't answer twice
  const fresh = await query(
    `INSERT INTO social_messages (conversation_id, direction, external_id, type, body) VALUES ($1, 'in', $2, $3, $4)
     ON CONFLICT (external_id) WHERE external_id IS NOT NULL DO NOTHING RETURNING id`,
    [conv.id, m.id, m.type, JSON.stringify(m)],
  );
  if (!fresh.length) return false;

  // Add-on not active (once it's priced): stay quiet rather than half-work
  if (!(await whatsappAddonActive(store.id))) return false;

  // The vendor is chatting from their phone: don't answer over them
  const hold = conv.state?.humanUntil ? Date.parse(conv.state.humanUntil) : NaN;
  if (hold > Date.now()) return false;

  void markRead(conn, m.id);
  let inbound = parseInbound(m);
  // WhatsApp cart orders name items by catalog retailer ID: map them to Duka products
  if (inbound.kind === "order") {
    const ids = await resolveRetailerIds(store.id, inbound.items.map((i) => i.product_retailer_id));
    inbound = {
      kind: "order",
      items: inbound.items
        .filter((i) => ids.has(i.product_retailer_id))
        .map((i) => {
          const r = ids.get(i.product_retailer_id)!;
          return { product_retailer_id: r.v ? `${r.p}:${r.v}` : r.p, quantity: i.quantity };
        }),
    };
  }
  const result = await handleMessage(
    { store, catalogId: conn.catalog_id, state: conv.state ?? {}, conversationId: conv.id, customer: { ref: m.from, name } },
    inbound,
  );
  for (const reply of result.replies) await sendWhatsApp(conn, m.from, reply, conv.id);
  await query(`UPDATE social_conversations SET state = $2, updated_at = NOW() WHERE id = $1`, [conv.id, JSON.stringify(result.state)]);

  if (result.forward) {
    const { notifyStoreEvent } = await import("@/lib/push");
    void notifyStoreEvent(store.id, {
      type: "whatsapp_message",
      title: `💬 WhatsApp message from ${name ?? `+${m.from}`}`,
      body: `${result.forward.slice(0, 180)}\nReply: wa.me/${m.from}`,
      data: { phone: m.from },
      url: "/dashboard/channels",
    }).catch(() => {});
  }
  return true;
}
