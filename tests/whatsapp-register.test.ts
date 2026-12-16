import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/db", () => ({ query: vi.fn(async () => []), queryOne: vi.fn(async () => null) }));
vi.mock("@/lib/meta/graph", () => ({ graph: vi.fn() }));

import { graph } from "@/lib/meta/graph";
import { ensureRegistered, isLive } from "@/lib/meta/connect";

// A connected number must be registered, or wa.me says "not on WhatsApp".
// Decided per number, not by which signup flow the app uses.

type Reply = { ok: true; data: Record<string, unknown> } | { ok: false; error: string };
function meta(state: Reply, biz: Reply = { ok: true, data: {} }) {
  const calls: string[] = [];
  vi.mocked(graph).mockImplementation(async (path: string, opts?: { query?: Record<string, string> }) => {
    calls.push(path);
    if (path.endsWith("/register")) return { ok: true, data: { success: true } } as never;
    return (opts?.query?.fields === "is_on_biz_app" ? biz : state) as never;
  });
  return calls;
}

beforeEach(() => {
  vi.mocked(graph).mockReset();
  delete process.env.META_ES_FEATURE_TYPE;
});

describe("isLive", () => {
  it("is live only once registered on the Cloud API and connected", () => {
    expect(isLive({ platform_type: "CLOUD_API", status: "CONNECTED" })).toBe(true);
    expect(isLive({ platform_type: "NOT_APPLICABLE", status: "PENDING" })).toBe(false);
    expect(isLive({ platform_type: "CLOUD_API", status: "PENDING" })).toBe(false);
    expect(isLive({ is_on_biz_app: true })).toBe(true);
    expect(isLive(null)).toBeNull();
  });
});

describe("ensureRegistered", () => {
  it("registers a fresh number even when the app uses the Business-app signup", async () => {
    process.env.META_ES_FEATURE_TYPE = "whatsapp_business_app_onboarding";
    const calls = meta({ ok: true, data: { platform_type: "NOT_APPLICABLE", status: "PENDING" } }, { ok: true, data: { is_on_biz_app: false } });
    expect(await ensureRegistered("555", "tok")).toEqual({ ok: true });
    expect(calls).toContain("555/register");
  });

  it("leaves a Business-app (coexistence) number alone", async () => {
    const calls = meta({ ok: true, data: { status: "CONNECTED" } }, { ok: true, data: { is_on_biz_app: true } });
    await ensureRegistered("555", "tok");
    expect(calls).not.toContain("555/register");
  });

  it("leaves an already-live number alone, even if the extra field isn't supported", async () => {
    const calls = meta({ ok: true, data: { platform_type: "CLOUD_API", status: "CONNECTED" } }, { ok: false, error: "unknown field" });
    await ensureRegistered("555", "tok");
    expect(calls).not.toContain("555/register");
  });

  it("falls back to the signup flow when Meta can't be asked", async () => {
    let calls = meta({ ok: false, error: "down" });
    await ensureRegistered("555", "tok");
    expect(calls).toContain("555/register");

    process.env.META_ES_FEATURE_TYPE = "whatsapp_business_app_onboarding";
    calls = meta({ ok: false, error: "down" });
    await ensureRegistered("555", "tok");
    expect(calls).not.toContain("555/register");
  });

  it("reports Meta's error when registering fails", async () => {
    vi.mocked(graph).mockImplementation(async (path: string) =>
      (path.endsWith("/register") ? { ok: false, error: "PIN mismatch" } : { ok: true, data: { platform_type: "NOT_APPLICABLE" } }) as never,
    );
    expect(await ensureRegistered("555", "tok")).toEqual({ ok: false, error: "PIN mismatch" });
  });
});

describe("registering with the vendor's PIN", () => {
  it("sends the vendor's PIN and explains a PIN mismatch", async () => {
    const bodies: unknown[] = [];
    vi.mocked(graph).mockImplementation(async (path: string, opts?: { body?: unknown }) => {
      if (path.endsWith("/register")) {
        bodies.push(opts?.body);
        return { ok: false, error: "PIN mismatch (#133005)", code: 133005 } as never;
      }
      return { ok: true, data: { platform_type: "NOT_APPLICABLE" } } as never;
    });
    const r = await ensureRegistered("555", "tok", "123456");
    expect(bodies[0]).toMatchObject({ pin: "123456" });
    expect(r).toMatchObject({ ok: false, code: 133005 });
    expect(!r.ok && r.error).toMatch(/two-step verification PIN/);
  });
});

describe("registerError: number still on a phone", () => {
  const raw = "This number is registered to an existing WhatsApp account. To use this number, disconnect it from the existing account. (#100)";
  it("explains both ways out when the Business-app signup is offered", async () => {
    process.env.META_ES_FEATURE_TYPE = "whatsapp_business_app_onboarding";
    const { registerError } = await import("@/lib/meta/connect");
    const msg = registerError(100, raw);
    expect(msg).toMatch(/connect your existing WhatsApp Business app/);
    expect(msg).toMatch(/Delete my account/);
  });
  it("explains moving the number when only fresh numbers are supported", async () => {
    delete process.env.META_ES_FEATURE_TYPE;
    const { registerError } = await import("@/lib/meta/connect");
    const msg = registerError(100, raw);
    expect(msg).not.toMatch(/existing WhatsApp Business app/);
    expect(msg).toMatch(/Finish setup/);
  });
});
