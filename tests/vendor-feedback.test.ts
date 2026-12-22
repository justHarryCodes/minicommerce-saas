import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/db", () => ({ query: vi.fn(), queryOne: vi.fn() }));
vi.mock("@/lib/auth", () => ({ verifySession: vi.fn() }));
vi.mock("@/lib/access", () => ({ getStoreAccess: vi.fn() }));
vi.mock("@/lib/plan", () => ({ getEffectivePlan: vi.fn() }));
vi.mock("@/lib/admin-auth", () => ({ verifyAdminSession: vi.fn() }));

import { query, queryOne } from "@/lib/db";
import { verifySession } from "@/lib/auth";
import { getStoreAccess } from "@/lib/access";
import { getEffectivePlan } from "@/lib/plan";
import { verifyAdminSession } from "@/lib/admin-auth";
import { GET as vendorGET, POST as vendorPOST } from "@/app/api/dashboard/feedback/route";
import { GET as adminGET } from "@/app/api/admin/feedback/route";
import { shouldAskFeedback, skipFeedback } from "@/lib/vendor-feedback";
import {
  csvCell,
  FEEDBACK_MAX_SKIPS,
  FeedbackAnswersSchema,
  feedbackCsv,
  summarizeFeedback,
  type FeedbackResponse,
} from "@/lib/vendor-feedback-shared";

// Post-signup vendor feedback survey: the vendor's submit/skip route, who gets
// asked, the admin's read route and the summary maths.

const STORE = "3f1c2b9e-1111-4222-8333-444455556666";
const OTHER = "9a9a9a9a-1111-4222-8333-444455556666";
const DAY = 86_400_000;

const post = (body: unknown) =>
  vendorPOST(new NextRequest("http://x/api/dashboard/feedback", { method: "POST", body: JSON.stringify(body) }));
const admin = (qs = "") => adminGET(new NextRequest(`http://x/api/admin/feedback${qs ? `?${qs}` : ""}`));
const sqlCalls = (needle: string) => [...vi.mocked(query).mock.calls, ...vi.mocked(queryOne).mock.calls].filter(([s]) => String(s).includes(needle));

const answers = { signupRating: 4, interfaceRating: 2, recommend: 9, choseReasons: ["whatsapp", "price"], soldBefore: "whatsapp_instagram", confusing: "  Delivery fees  ", improve: "" };

function row(p: Partial<FeedbackResponse>): FeedbackResponse {
  return {
    id: "f1", store_id: STORE, store_name: "Amaka Wears", store_slug: "amaka", plan_name: "Free", is_pro: false,
    signup_rating: 5, interface_rating: 4, recommend: null, chose_reasons: [], sold_before: null,
    confusing: null, improve: null, skip_count: 0, submitted_at: "2026-12-01T10:00:00Z", ...p,
  };
}

beforeEach(() => {
  vi.mocked(verifySession).mockReset().mockResolvedValue({ firebaseUid: "uid-1", email: "ada@example.com" });
  vi.mocked(getStoreAccess).mockReset().mockResolvedValue({
    store: { id: STORE, name: "Amaka Wears", slug: "amaka", createdAt: new Date(Date.now() - 2 * DAY).toISOString() },
    role: "owner",
    memberId: null,
  } as never);
  vi.mocked(getEffectivePlan).mockReset().mockResolvedValue({ id: "plan-free", name: "Free", isPro: false } as never);
  vi.mocked(verifyAdminSession).mockReset().mockResolvedValue({ firebaseUid: "a", email: "boss@dukanigeria.com", role: "admin" });
  vi.mocked(query).mockReset().mockImplementation(async (sql: unknown) =>
    (String(sql).includes("INSERT INTO vendor_feedback") ? [{ id: "f1" }] : []) as never,
  );
  vi.mocked(queryOne).mockReset().mockResolvedValue(null as never);
});

describe("vendor feedback: submitting", () => {
  it("needs a signed-in store owner", async () => {
    vi.mocked(verifySession).mockResolvedValue(null);
    expect((await post({ action: "submit", answers })).status).toBe(401);
    vi.mocked(verifySession).mockResolvedValue({ firebaseUid: "uid-1", email: "a@b.c" });
    vi.mocked(getStoreAccess).mockResolvedValue(null);
    expect((await post({ action: "submit", answers })).status).toBe(404);
  });

  it("team members can't answer for the store", async () => {
    vi.mocked(getStoreAccess).mockResolvedValue({ store: { id: STORE }, role: "staff", memberId: "m1" } as never);
    expect((await post({ action: "submit", answers })).status).toBe(403);
    expect((await vendorGET()).status).toBe(403);
    expect(sqlCalls("vendor_feedback")).toHaveLength(0);
  });

  it("validates the answers", async () => {
    expect((await post({ action: "submit", answers: { ...answers, signupRating: 6 } })).status).toBe(422);
    expect((await post({ action: "submit", answers: { interfaceRating: 3 } })).status).toBe(422);
    expect((await post({ action: "submit", answers: { ...answers, choseReasons: ["hacker"] } })).status).toBe(422);
    expect((await post({ action: "submit", answers: { ...answers, improve: "x".repeat(2001) } })).status).toBe(422);
    expect((await post({ action: "delete" })).status).toBe(422);
    expect(sqlCalls("INSERT INTO vendor_feedback")).toHaveLength(0);
  });

  it("saves against the session's own store (never one in the body), with the plan", async () => {
    const res = await post({ action: "submit", storeId: OTHER, answers: { ...answers, storeId: OTHER } });
    expect(res.status).toBe(200);
    const [sql, params] = sqlCalls("INSERT INTO vendor_feedback")[0];
    expect(String(sql)).toContain("WHERE vendor_feedback.status <> 'answered'");
    expect(params).toEqual([STORE, "uid-1", "plan-free", "Free", false, 4, 2, 9, ["whatsapp", "price"], "whatsapp_instagram", "Delivery fees", null]);
    expect(JSON.stringify(params)).not.toContain(OTHER);
  });

  it("won't take a second answer", async () => {
    vi.mocked(query).mockImplementation(async () => [] as never);
    expect((await post({ action: "submit", answers })).status).toBe(409);
  });

  it("skip snoozes it, and gives up after the limit", async () => {
    vi.mocked(queryOne).mockResolvedValue({ skip_count: 1, status: "pending" } as never);
    expect(await (await post({ action: "skip" })).json()).toEqual({ ok: true, skips: 1, done: false });
    const [sql, params] = sqlCalls("skip_count + 1")[0];
    expect(String(sql)).toContain("WHERE vendor_feedback.status = 'pending'");
    expect(params).toEqual([STORE, "uid-1", 3, FEEDBACK_MAX_SKIPS]);

    vi.mocked(queryOne).mockResolvedValue({ skip_count: FEEDBACK_MAX_SKIPS, status: "declined" } as never);
    expect(await skipFeedback(STORE, "uid-1")).toEqual({ skips: FEEDBACK_MAX_SKIPS, done: true });
  });
});

describe("vendor feedback: who gets asked", () => {
  const now = new Date("2026-12-16T12:00:00Z");
  const fresh = { id: STORE, created_at: new Date(now.getTime() - 3 * DAY).toISOString() };

  it("new stores with no answer yet", async () => {
    expect(await shouldAskFeedback(fresh, now)).toBe(true);
  });

  it("not stores older than the window, or without a date", async () => {
    expect(await shouldAskFeedback({ id: STORE, created_at: new Date(now.getTime() - 31 * DAY).toISOString() }, now)).toBe(false);
    expect(await shouldAskFeedback({ id: STORE, created_at: null }, now)).toBe(false);
  });

  it("not once answered or given up; not while snoozed", async () => {
    vi.mocked(queryOne).mockResolvedValue({ status: "answered", next_ask_at: null } as never);
    expect(await shouldAskFeedback(fresh, now)).toBe(false);
    vi.mocked(queryOne).mockResolvedValue({ status: "declined", next_ask_at: null } as never);
    expect(await shouldAskFeedback(fresh, now)).toBe(false);
    vi.mocked(queryOne).mockResolvedValue({ status: "pending", next_ask_at: new Date(now.getTime() + DAY).toISOString() } as never);
    expect(await shouldAskFeedback(fresh, now)).toBe(false);
    vi.mocked(queryOne).mockResolvedValue({ status: "pending", next_ask_at: new Date(now.getTime() - 1000).toISOString() } as never);
    expect(await shouldAskFeedback(fresh, now)).toBe(true);
  });

  it("GET tells the dashboard", async () => {
    expect(await (await vendorGET()).json()).toEqual({ ask: true });
  });
});

describe("admin feedback", () => {
  it("is admin-only", async () => {
    vi.mocked(verifyAdminSession).mockResolvedValue(null);
    expect((await admin()).status).toBe(403);
    expect((await admin("format=csv")).status).toBe(403);
    expect(sqlCalls("FROM vendor_feedback")).toHaveLength(0);
  });

  it("rejects bad filters", async () => {
    expect((await admin("from=yesterday")).status).toBe(422);
    expect((await admin("rating=7")).status).toBe(422);
  });

  it("filters with parameters only", async () => {
    vi.mocked(query).mockResolvedValue([row({ recommend: 10 })] as never);
    const res = await admin("from=2026-12-01&to=2026-12-15&plan=Pro'; DROP TABLE stores;--&rating=low");
    const data = await res.json();
    expect(data.summary.count).toBe(1);
    const [sql, params] = sqlCalls("FROM vendor_feedback f")[0];
    expect(String(sql)).not.toContain("DROP TABLE");
    expect(String(sql)).toContain("LEAST(f.signup_rating, f.interface_rating) <= 2");
    expect(params).toEqual(["2026-12-01", "2026-12-15", "Pro'; DROP TABLE stores;--", 2000]);
  });

  it("exports CSV", async () => {
    vi.mocked(query).mockResolvedValue([row({ improve: "=HYPERLINK(\"x\")", chose_reasons: ["whatsapp"] })] as never);
    const res = await admin("format=csv");
    expect(res.headers.get("content-type")).toContain("text/csv");
    expect(res.headers.get("content-disposition")).toMatch(/attachment; filename="duka-vendor-feedback-\d{4}-\d{2}-\d{2}\.csv"/);
    const text = await res.text();
    expect(text.split("\r\n")[0]).toContain("Sign-up (1-5)");
    expect(text).toContain("Sell on WhatsApp");
    expect(text).toContain(`"'=HYPERLINK(""x"")"`);
  });
});

describe("feedback maths", () => {
  it("averages, distribution and NPS", () => {
    const s = summarizeFeedback([
      row({ signup_rating: 5, interface_rating: 4, recommend: 10, chose_reasons: ["price", "whatsapp"] }),
      row({ signup_rating: 4, interface_rating: 2, recommend: 6, chose_reasons: ["price"], sold_before: "physical_shop" }),
      row({ signup_rating: 2, interface_rating: 3, recommend: null }),
    ]);
    expect(s.count).toBe(3);
    expect(s.signupAvg).toBe(3.7);
    expect(s.interfaceAvg).toBe(3);
    expect(s.signupDist).toEqual([0, 1, 0, 1, 1]);
    expect(s.recommendAvg).toBe(8);
    expect(s.npsAnswers).toBe(2);
    expect(s.nps).toBe(0); // one promoter, one detractor
    expect(s.reasons.map((r) => [r.value, r.count])).toEqual([["price", 2], ["whatsapp", 1]]);
    expect(s.soldBefore).toEqual([{ value: "physical_shop", label: "Physical shop or market", count: 1 }]);
  });

  it("empty is empty, not zero", () => {
    const s = summarizeFeedback([]);
    expect([s.signupAvg, s.interfaceAvg, s.nps]).toEqual([null, null, null]);
  });

  it("schema trims text, blanks become null, duplicate reasons collapse", () => {
    const a = FeedbackAnswersSchema.parse({ signupRating: 3, interfaceRating: 3, confusing: "   ", improve: " More themes ", choseReasons: ["ad", "ad"] });
    expect(a).toMatchObject({ confusing: null, improve: "More themes", choseReasons: ["ad"] });
  });

  it("CSV cells are quoted and defused", () => {
    expect(csvCell('say "hi", ok')).toBe('"say ""hi"", ok"');
    expect(csvCell("+234 800")).toBe("'+234 800");
    expect(csvCell(null)).toBe("");
    expect(feedbackCsv([]).split("\r\n")).toHaveLength(2);
  });
});
