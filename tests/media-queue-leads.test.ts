import { describe, expect, it, vi } from "vitest";
import sharp from "sharp";

vi.mock("@/lib/db", () => ({ query: vi.fn(async () => []), queryOne: vi.fn(async () => null), withTransaction: vi.fn() }));
vi.mock("@/lib/redis", () => ({ safeRedis: vi.fn(async (_op: unknown, fallback: unknown) => fallback) }));

import { compressImage, IMAGE_TARGET_BYTES, videoBitrateKbps } from "@/lib/media-compress";
import { enqueue } from "@/lib/queue";
import { cronSlot } from "@/lib/cron-slot";
import { parseContact, questionFor, suggestedTheme, validChoice } from "@/lib/site-leads-shared";
import { backupKeyFor } from "@/lib/r2";

/** A busy, photo-like test image (noise compresses badly, like a detailed photo). */
async function photo(w: number, h: number): Promise<Buffer> {
  const raw = Buffer.alloc(w * h * 3);
  for (let i = 0; i < raw.length; i++) raw[i] = (i * 7 + ((i / w) | 0) * 13 + Math.floor(Math.random() * 40)) & 255;
  return sharp(raw, { raw: { width: w, height: h, channels: 3 } }).jpeg({ quality: 95 }).toBuffer();
}

describe("image compression", () => {
  it("brings a big phone photo down to about 150 KB as WebP, max 1600 px", async () => {
    const input = await photo(3000, 2000);
    const out = await compressImage(input);
    expect(out.format).toBe("webp");
    expect(Math.max(out.width, out.height)).toBeLessThanOrEqual(1600);
    expect(out.bytes).toBeLessThan(input.length);
    expect(out.bytes).toBeLessThanOrEqual(IMAGE_TARGET_BYTES * 1.6); // noise is the worst case; real photos land well under
  }, 60_000);

  it("keeps a small, simple image at high quality", async () => {
    const input = await sharp({ create: { width: 800, height: 800, channels: 3, background: "#f59e0b" } }).png().toBuffer();
    const out = await compressImage(input);
    expect(out.quality).toBe(86);
    expect(out.width).toBe(800);
  });
});

describe("video bitrate", () => {
  it("aims for about 8 MB whatever the length, within sensible limits", () => {
    expect(videoBitrateKbps(30)).toBe(2141); // 30 s: high quality, ~8 MB
    expect(videoBitrateKbps(10)).toBe(2500); // short clip: capped, small file anyway
    expect(videoBitrateKbps(600)).toBe(500); // very long: floor, so it stays watchable
  });
});

describe("background queue", () => {
  it("queues nothing (caller does the work) when no worker is running", async () => {
    expect(await enqueue("cron.tick", { slot: "x" })).toBe(false);
  });

  it("cron slots are 30-minute buckets without ':' (BullMQ job ids)", () => {
    expect(cronSlot(new Date("2026-12-08T10:44:00Z"))).toBe("2026-12-08T10-30");
    expect(cronSlot(new Date("2026-12-08T10:05:00Z"))).toBe("2026-12-08T10-00");
  });

  it("R2 keys are tidy and stable", () => {
    expect(backupKeyFor("images", "duka/uid123/abc def", "WEBP")).toBe("images/duka/uid123/abc_def.webp");
  });
});

describe("welcome guide (lead engine)", () => {
  it("accepts WhatsApp numbers in the ways people type them, or an email", () => {
    expect(parseContact("0803 123 4567")).toEqual({ value: "2348031234567", kind: "whatsapp" });
    expect(parseContact("+234 803-123-4567")).toEqual({ value: "2348031234567", kind: "whatsapp" });
    expect(parseContact("Ada@Shop.ng")).toEqual({ value: "ada@shop.ng", kind: "email" });
    expect(parseContact("12345")).toBeNull();
  });

  it("only accepts the offered answers", () => {
    expect(validChoice("offer", "products", {})).toBe(true);
    expect(validChoice("offer", "<script>", {})).toBe(false);
    expect(validChoice("what", "salon", {})).toBe(true);
  });

  it("asks a service question to service businesses and suggests a fitting theme", () => {
    expect(questionFor("what", { offer: "services" }).title).toMatch(/service/);
    expect(suggestedTheme({ what: "fashion" })).toBe("ankara");
    expect(suggestedTheme({ what: "unknown" })).toBe("classic");
  });
});
