import { describe, it, expect, vi, beforeEach } from "vitest";
import { randomBytes } from "crypto";

vi.mock("@/lib/db", () => ({ query: vi.fn(async () => []), queryOne: vi.fn(async () => null) }));
vi.mock("@/lib/meta/graph", () => ({ graph: vi.fn() }));

import { query } from "@/lib/db";
import { graph } from "@/lib/meta/graph";
import { exchangeAndFind, findAccount, NO_ACCOUNT_SHARED, NO_NUMBER_YET, onboard } from "@/lib/meta/connect";

// Connecting a vendor's number after Meta's signup: which account and number,
// and what the vendor is told when a step fails.

type Reply = { ok: true; data: unknown } | { ok: false; error: string; code?: number };
const ok = (data: unknown): Reply => ({ ok: true, data });

/** Answer Graph calls by path; anything unlisted succeeds empty. */
function meta(routes: Record<string, Reply>) {
  const calls: string[] = [];
  vi.mocked(graph).mockImplementation(async (path: string) => {
    calls.push(path);
    return (routes[path] ?? ok({})) as never;
  });
  return calls;
}

beforeEach(() => {
  vi.mocked(graph).mockReset();
  vi.mocked(query).mockClear();
  Object.assign(process.env, { META_APP_ID: "123", META_APP_SECRET: "s", META_TOKEN_ENCRYPTION_KEY: randomBytes(32).toString("hex") });
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("findAccount", () => {
  it("uses the account and number the popup reported, without asking Meta", async () => {
    const calls = meta({});
    expect(await findAccount("T", { wabaId: "11111", phoneNumberId: "22222", businessId: "33333" })).toEqual({
      ok: true, wabaId: "11111", phoneNumberId: "22222", businessId: "33333",
    });
    expect(calls).toEqual([]);
  });

  it("finds the number in the account the popup reported, even when the token lists no accounts", async () => {
    // A freshly created account: FINISH_ONLY_WABA, and "all accounts" access has no target IDs
    meta({
      debug_token: ok({ data: { granular_scopes: [{ scope: "whatsapp_business_management" }] } }),
      "55555/phone_numbers": ok({ data: [{ id: "66666" }] }),
    });
    expect(await findAccount("T", { wabaId: "55555" })).toMatchObject({ ok: true, wabaId: "55555", phoneNumberId: "66666" });
  });

  it("falls back to the business's WhatsApp accounts", async () => {
    meta({
      debug_token: ok({ data: { granular_scopes: [{ scope: "business_management", target_ids: ["77777"] }] } }),
      "77777/owned_whatsapp_business_accounts": ok({ data: [{ id: "88888" }] }),
      "88888/phone_numbers": ok({ data: [{ id: "99999" }] }),
    });
    expect(await findAccount("T")).toMatchObject({ ok: true, wabaId: "88888", phoneNumberId: "99999" });
  });

  it("says the account has no number yet, rather than that nothing was shared", async () => {
    meta({ debug_token: ok({ data: { granular_scopes: [] } }), "55555/phone_numbers": ok({ data: [] }) });
    expect(await findAccount("T", { wabaId: "55555" })).toEqual({ ok: false, error: NO_NUMBER_YET });
  });

  it("says no account was shared when the token reaches none", async () => {
    meta({ debug_token: ok({ data: { granular_scopes: [{ scope: "whatsapp_business_messaging" }] } }) });
    expect(await findAccount("T")).toEqual({ ok: false, error: NO_ACCOUNT_SHARED });
  });

  it("ignores IDs that aren't Meta's numeric IDs", async () => {
    const calls = meta({ debug_token: ok({ data: {} }) });
    expect(await findAccount("T", { wabaId: "../me", phoneNumberId: "1" })).toEqual({ ok: false, error: NO_ACCOUNT_SHARED });
    expect(calls).toEqual(["debug_token"]);
  });
});

describe("exchangeAndFind", () => {
  it("names the code exchange when Meta refuses it", async () => {
    meta({ "oauth/access_token": { ok: false, error: "Error validating verification code (#100)", code: 100 } });
    const r = await exchangeAndFind("code", {});
    expect(r.ok).toBe(false);
    expect(!r.ok && r.error).toMatch(/didn't accept the signup.*Error validating verification code/);
  });
});

describe("onboard", () => {
  const ids = { wabaId: "55555", phoneNumberId: "66666" };
  const insert = () => vi.mocked(query).mock.calls.find(([s]) => String(s).includes("INSERT INTO social_connections"));

  it("still saves the number when linking the account fails, with the reason to retry", async () => {
    meta({
      "55555/subscribed_apps": { ok: false, error: "Permissions error (#200)", code: 200 },
      "66666": ok({ status: "CONNECTED", platform_type: "CLOUD_API", display_phone_number: "+234 801", verified_name: "Ada" }),
    });
    const r = await onboard("store-1", "T", ids);
    expect(r).toMatchObject({ ok: true });
    expect(r.ok && r.warning).toMatch(/Couldn't link your WhatsApp account.*Permissions error/);
    const row = insert()!;
    expect(row[1]?.slice(0, 3)).toEqual(["store-1", "66666", "55555"]);
    expect(String(row[1]?.[7])).toMatch(/Couldn't link/);
  });

  it("connects cleanly when every step works", async () => {
    meta({ "66666": ok({ status: "CONNECTED", platform_type: "CLOUD_API" }) });
    expect(await onboard("store-1", "T", ids)).toEqual({ ok: true, warning: null, businessApp: false });
    expect(insert()![1]?.[7]).toBeNull();
  });

  it("reports a failed save instead of throwing", async () => {
    meta({ "66666": ok({ status: "CONNECTED", platform_type: "CLOUD_API" }) });
    vi.mocked(query).mockImplementation(async (sql: string) => {
      if (sql.includes("INSERT INTO social_connections")) throw new Error("db down");
      return [] as never;
    });
    const r = await onboard("store-1", "T", ids);
    expect(r.ok).toBe(false);
    expect(!r.ok && r.error).toMatch(/couldn't save/);
    vi.mocked(query).mockImplementation(async () => [] as never);
  });
});
