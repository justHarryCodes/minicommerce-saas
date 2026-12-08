import { describe, expect, it } from "vitest";
import { friendlySignupError } from "@/lib/meta/signup-errors";

describe("friendlySignupError", () => {
  it("explains a number held by another business portfolio", () => {
    const meta = "This number is already on a WhatsApp Business account in a business portfolio you don't manage. Ask an admin of that portfolio for admin access, or to remove the number. Or enter a different number.\n(#3441067:01a254b2-34dc-74e6-a31a-72f9d68f350d)";
    const out = friendlySignupError(meta);
    expect(out).toMatch(/already connected to WhatsApp through another business account/);
    expect(out).toMatch(/release the number/);
    expect(out).toContain("(Meta ref 3441067)");
  });

  it("keeps Meta's text when it's something new", () => {
    expect(friendlySignupError("Brand new Meta message")).toBe("Brand new Meta message");
  });

  it("has a fallback when Meta sends nothing", () => {
    expect(friendlySignupError(undefined)).toMatch(/couldn't finish connecting/);
  });
});
