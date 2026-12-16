import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/db", () => ({ query: vi.fn(), queryOne: vi.fn() }));
vi.mock("@/lib/plan", () => ({ hasFeature: vi.fn(async () => true) }));

import { query } from "@/lib/db";
import { processWhatsAppWebhook } from "@/lib/meta/inbound";
import { deliveryFailure } from "@/lib/meta/whatsapp";

// Replies Meta accepted but couldn't deliver: kept for the dashboard, cleared once one gets through.

beforeEach(() => {
  vi.mocked(query).mockReset().mockResolvedValue([] as never);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

const statuses = (s: object[]) => ({
  object: "whatsapp_business_account",
  entry: [{ changes: [{ field: "messages", value: { metadata: { phone_number_id: "555" }, statuses: s } }] }],
});
const updates = () => vi.mocked(query).mock.calls.filter(([s]) => String(s).startsWith("UPDATE") && String(s).includes("delivery_error"));

describe("delivery reports", () => {
  it("a failed reply is saved in words, with Meta's code", async () => {
    await processWhatsAppWebhook(statuses([{ id: "wamid.1", status: "failed", errors: [{ code: 131042, title: "Business eligibility payment issue" }] }]));
    const [sql, params] = updates()[0];
    expect(String(sql)).toContain("SET delivery_error = $2");
    expect(params?.[0]).toBe("555");
    expect(String(params?.[1])).toMatch(/payment method.*\(#131042\)/);
  });

  it("a delivered reply clears it", async () => {
    await processWhatsAppWebhook(statuses([{ id: "wamid.2", status: "delivered" }]));
    expect(String(updates()[0][0])).toContain("SET delivery_error = NULL");
  });

  it("sent-only reports change nothing", async () => {
    await processWhatsAppWebhook(statuses([{ id: "wamid.3", status: "sent" }]));
    expect(updates()).toHaveLength(0);
  });

  it("unknown codes keep Meta's own words", () => {
    expect(deliveryFailure({ code: 999, title: "Odd", error_data: { details: "Something specific" } })).toBe("A reply couldn't be delivered. Odd: Something specific (#999)");
    expect(deliveryFailure(undefined)).toBe("A reply couldn't be delivered. unknown reason");
  });
});
