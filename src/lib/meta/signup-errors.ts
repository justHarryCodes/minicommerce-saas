// Meta's WhatsApp signup errors in plain words, with what the vendor can do.
// Meta's own messages are technical and end in a reference like
// "(#3441067:01a2…)"; vendors can't act on that. Browser-safe.

const RULES: { test: RegExp; say: string }[] = [
  {
    // The number belongs to a WhatsApp Business account in someone else's portfolio
    test: /already (on|registered|in use).*whatsapp business account|business portfolio you don'?t manage|already registered with another (business|account)/i,
    say: "This number is already connected to WhatsApp through another business account, often an earlier setup or another WhatsApp provider (like Wati, Interakt or 360dialog). Ask whoever set it up to remove or release the number, then try again. Or use a different number.",
  },
  {
    test: /(not|isn'?t) (eligible|supported).*(coexist|business app)|business app.*(not eligible|version)/i,
    say: "This number can't be connected from the WhatsApp Business app yet. Update the WhatsApp Business app on your phone, make sure the number has used it for a while, then try again. Or use a different number.",
  },
  {
    test: /verif(y|ication) code|otp|code (is )?(invalid|incorrect|expired)/i,
    say: "The verification code didn't work. Request a new code and enter it within a few minutes.",
  },
  {
    test: /permission|not authori[sz]ed|role|access (is )?(denied|restricted)/i,
    say: "Your Facebook account doesn't have permission for this step. Use an account that's an admin of your business on Facebook, then try again.",
  },
  {
    test: /something went wrong|try again later|temporar/i,
    say: "Meta couldn't finish the connection just now. Wait a few minutes and try again. If it keeps happening, message Duka support.",
  },
];

/** Meta's error message -> what to tell the vendor. Keeps Meta's reference for support. */
export function friendlySignupError(message: string | null | undefined): string {
  const raw = (message ?? "").trim();
  const ref = raw.match(/\(#?(\d{4,})[:)]/)?.[1];
  const hit = RULES.find((r) => r.test.test(raw));
  if (!hit) return raw || "Meta couldn't finish connecting your WhatsApp. Please try again.";
  return ref ? `${hit.say} (Meta ref ${ref})` : hit.say;
}
