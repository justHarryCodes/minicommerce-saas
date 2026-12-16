import { describe, it, expect, vi, beforeEach } from "vitest";
import { randomBytes } from "crypto";

vi.mock("@/lib/db", () => ({ query: vi.fn(), queryOne: vi.fn() }));
vi.mock("@/lib/plan", () => ({ hasFeature: vi.fn(async () => true) }));
vi.mock("@/lib/push", () => ({ notifyStoreEvent: vi.fn(async () => {}) }));

import { query, queryOne } from "@/lib/db";
import { processWhatsAppWebhook, HUMAN_HOLD_MS } from "@/lib/meta/inbound";
import { onboard } from "@/lib/meta/connect";

// Numbers shared with the WhatsApp Business app on the vendor's phone (coexistence).

beforeEach(() => {
  Object.assign(process.env, {
    META_APP_ID: "123",
    META_APP_SECRET: "app-secret",
    META_TOKEN_ENCRYPTION_KEY: randomBytes(32).toString("hex"),
    WHATSAPP_TEST_PHONE_NUMBER_ID: "555",
    WHATSAPP_TEST_ACCESS_TOKEN: "test-token",
  });
  vi.mocked(query).mockReset().mockResolvedValue([] as never);
  vi.mocked(queryOne).mockReset().mockResolvedValue(null as never);
  vi.unstubAllGlobals();
  vi.spyOn(console, "info").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

/** Graph API stub: answers by path, records calls. */
function graphStub(numberState: object) {
  const calls: { path: string; body: unknown }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: unknown, init?: RequestInit) => {
      const u = new URL(String(url));
      const path = u.pathname.replace(/^\/v[\d.]+\//, "");
      calls.push({ path, body: init?.body ? JSON.parse(String(init.body)) : null });
      if (path === "66666" && u.searchParams.get("fields")?.includes("status")) return new Response(JSON.stringify(numberState));
      if (path === "66666" && u.searchParams.get("fields") === "is_on_biz_app") return new Response(JSON.stringify(numberState));
      if (path.endsWith("smb_app_data")) return new Response(JSON.stringify({ messaging_product: "whatsapp", request_id: "r1" }));
      return new Response(JSON.stringify({ success: true }));
    }),
  );
  return calls;
}

describe("connecting a WhatsApp Business app number", () => {
  const ids = { wabaId: "55555", phoneNumberId: "66666" };

  it("doesn't register it, and copies contacts then chats to Duka", async () => {
    const calls = graphStub({ is_on_biz_app: true, platform_type: "CLOUD_API", status: "CONNECTED" });
    const r = await onboard("store-1", "T", ids);
    expect(r).toEqual({ ok: true, warning: null, businessApp: true });
    expect(calls.some((c) => c.path.endsWith("/register"))).toBe(false);
    const syncs = calls.filter((c) => c.path === "66666/smb_app_data").map((c) => (c.body as { sync_type: string }).sync_type);
    expect(syncs).toEqual(["smb_app_state_sync", "history"]);
  });

  it("a fresh number is registered and nothing is synced", async () => {
    const calls = graphStub({ is_on_biz_app: false, platform_type: "NOT_APPLICABLE", status: "PENDING" });
    const r = await onboard("store-1", "T", ids);
    expect(r).toMatchObject({ ok: true, businessApp: false });
    expect(calls.some((c) => c.path === "66666/register")).toBe(true);
    expect(calls.some((c) => c.path.endsWith("smb_app_data"))).toBe(false);
  });
});

describe("coexistence webhooks", () => {
  const conn = { id: "k", store_id: "s1", status: "active", external_id: "555", account_id: "55555", token_enc: null, token_source: "env_test" };

  it("the vendor's reply from their phone is logged and pauses the bot in that chat", async () => {
    vi.mocked(queryOne).mockImplementation(async (sql: unknown) => {
      const s = String(sql);
      if (s.includes("FROM social_connections")) return conn as never;
      if (s.includes("INSERT INTO social_conversations")) return { id: "c1" } as never;
      return null as never;
    });
    await processWhatsAppWebhook({
      object: "whatsapp_business_account",
      entry: [{ id: "55555", changes: [{ field: "smb_message_echoes", value: { metadata: { phone_number_id: "555" }, message_echoes: [{ id: "wamid.e1", from: "234900", to: "2348012345678", type: "text", text: { body: "Yes it's available" } }] } }] }],
    });
    const conv = vi.mocked(queryOne).mock.calls.find(([s]) => String(s).includes("INSERT INTO social_conversations"))!;
    expect(conv[1]?.slice(0, 2)).toEqual(["s1", "2348012345678"]);
    const until = Date.parse(String(conv[1]?.[2]));
    expect(until - Date.now()).toBeGreaterThan(HUMAN_HOLD_MS - 60_000);
    const msg = vi.mocked(query).mock.calls.find(([s]) => String(s).includes("INSERT INTO social_messages"))!;
    expect(msg[1]?.slice(0, 2)).toEqual(["c1", "wamid.e1"]);
  });

  it("while the vendor is chatting, the bot doesn't answer", async () => {
    const fetchMock = vi.fn(async () => new Response("{}"));
    vi.stubGlobal("fetch", fetchMock);
    vi.mocked(queryOne).mockImplementation(async (sql: unknown) => {
      const s = String(sql);
      if (s.includes("FROM social_connections")) return conn as never;
      if (s.includes("FROM stores")) return { id: "s1", name: "Amaka", slug: "amaka", is_active: true } as never;
      if (s.includes("INSERT INTO social_conversations")) return { id: "c1", state: { humanUntil: new Date(Date.now() + 60_000).toISOString() } } as never;
      return null as never;
    });
    vi.mocked(query).mockImplementation(async (sql: unknown) => (String(sql).includes("'in'") ? [{ id: 1 }] : []) as never);
    const r = await processWhatsAppWebhook({
      object: "whatsapp_business_account",
      entry: [{ changes: [{ field: "messages", value: { metadata: { phone_number_id: "555" }, messages: [{ id: "wamid.2", from: "2348012345678", type: "text", text: { body: "hi" } }] } }] }],
    });
    expect(r).toEqual({ handled: 0 });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("disconnecting Duka in the app marks the store's connection disconnected", async () => {
    await processWhatsAppWebhook({
      object: "whatsapp_business_account",
      entry: [{ id: "2949482758682047", changes: [{ field: "account_update", value: { event: "PARTNER_REMOVED", waba_info: { waba_id: "55555", owner_business_id: "1" } } }] }],
    });
    const upd = vi.mocked(query).mock.calls.find(([s]) => String(s).includes("UPDATE social_connections SET status = 'error'"))!;
    expect(upd[1]?.[0]).toBe("55555");
    expect(String(upd[1]?.[1])).toMatch(/disconnected/);
  });

  it("history and contact syncs are acknowledged without touching anything", async () => {
    const r = await processWhatsAppWebhook({ object: "whatsapp_business_account", entry: [{ changes: [{ field: "history", value: {} }, { field: "smb_app_state_sync", value: {} }] }] });
    expect(r).toEqual({ handled: 0 });
    expect(vi.mocked(queryOne)).not.toHaveBeenCalled();
  });
});
