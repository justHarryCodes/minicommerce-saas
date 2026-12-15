// Hand-written "get started" scripts. Each opens on the worry that stops a
// vendor starting (cost, getting paid, the first order, which plan), then
// walks the steps that answer it. Drafted against DUKA_FACTS (copy.ts) only:
// no invented numbers, customers, testimonials, real store names or discounts.
//
// On screen: a few words per step. The voice-over (the brand voice)
// says the rest, in clear, plain English.

import type { VoiceTag } from "../pains";

export type StoryKind = "start";

export type StoryBeat =
  /** Big words (kinetic type) */
  | { shot: "kinetic"; head: string; vo: string; eyebrow?: string }
  /** A phone tapping through the app: shop, link, add or track */
  | { shot: "flow"; flow: "shop" | "link" | "add" | "track"; head: string; vo: string }
  /** The vendor's phone filling with orders, payments and alerts */
  | { shot: "storm"; head: string; vo: string }
  /** A numbered step with the matching app screen (icon picks the screen) */
  | { shot: "step"; icon: string; head: string; text: string; vo: string };

export interface StoryScript {
  id: string;
  kind: StoryKind;
  /** Hook choices: on-screen words and what's said (the first 3 seconds) */
  hooks: { head: string; vo: string; tag?: VoiceTag }[];
  beats: StoryBeat[];
}

export const STORIES: StoryScript[] = [
  {
    id: "start-4",
    kind: "start",
    hooks: [
      { head: "Selling online feels *hard*?", vo: "Think selling online is hard, or expensive? It's simpler than you think.", tag: "warmly" },
      { head: "Still only selling in *DMs*?", vo: "Still selling only in your DMs? Here's how to open a real store, in four steps." },
    ],
    beats: [
      { shot: "kinetic", head: "No developer. *No wahala.*", vo: "You don't need a developer, or any money to start." },
      { shot: "step", icon: "sparkles", head: "Sign up *free*", text: "No card needed", vo: "Step one. Sign up at dukanigeria.com. It's free, and no card is needed." },
      { shot: "step", icon: "palette", head: "Name it, pick a *theme*", text: "Your own link", vo: "Step two. Name your store, get your own store link, and pick a theme." },
      { shot: "step", icon: "bag", head: "Add your *products*", text: "Photos and prices", vo: "Step three. Add your products, with photos, prices and how many you have." },
      { shot: "step", icon: "link", head: "Share your *link*", text: "WhatsApp, Instagram, TikTok", vo: "Step four. Share your link on WhatsApp, Instagram and TikTok... and you're open." },
    ],
  },
  {
    id: "start-pay",
    kind: "start",
    hooks: [
      { head: "Worried about *getting paid*?", vo: "Worried about how you'll actually get paid online?", tag: "curious" },
      { head: "Where does your *money go*?", vo: "When a customer pays online... where does your money go? Let's see." },
    ],
    beats: [
      { shot: "kinetic", head: "No more *proof of payment*", vo: "No more screenshots, and no more checking your bank app again and again." },
      { shot: "step", icon: "bank", head: "Add your *bank account*", text: "For your payouts", vo: "Step one. Add the bank account your payouts should go to." },
      { shot: "step", icon: "card", head: "Customers *pay*", text: "Card, transfer, USSD", vo: "Step two. Customers pay in your store, by card, transfer or USSD." },
      { shot: "step", icon: "check", head: "Confirmed *for you*", text: "Secured by Paystack", vo: "Step three. Duka Pay confirms the payment automatically. It's secured by Paystack." },
      { shot: "step", icon: "receipt", head: "Paid *next working day*", text: "To your bank", vo: "Step four. Your payout reaches your bank account the next working day." },
    ],
  },
  {
    id: "start-order",
    kind: "start",
    hooks: [
      { head: "First order? *Don't panic.*", vo: "Your first order just came in. Don't panic... here's what happens next.", tag: "cheerfully" },
      { head: "Order in! *Now what?*", vo: "Order in! Now what?", tag: "excited" },
    ],
    beats: [
      { shot: "kinetic", head: "No notebook *needed*", vo: "No notebook, no scrolling through chats. Duka keeps track for you." },
      { shot: "step", icon: "bell", head: "The order *comes in*", text: "Dashboard and app", vo: "Step one. The order shows up on your dashboard, and in the Duka Vendors app." },
      { shot: "step", icon: "box", head: "Pack it *up*", text: "Stock already updated", vo: "Step two. Pack it up. Your stock has already updated itself." },
      { shot: "step", icon: "truck", head: "Send it *out*", text: "Customer gets updates", vo: "Step three. Send it out. Your customer gets updates as it's shipped and delivered." },
      { shot: "step", icon: "receipt", head: "Receipt *sent*", text: "Every order", vo: "Step four. Every order gets a receipt, automatically. Done." },
    ],
  },
  {
    id: "start-plans",
    kind: "start",
    hooks: [
      { head: "Not sure *where to start*?", vo: "Not sure which Duka plan is right for your business? Here's a quick guide.", tag: "warmly" },
      { head: "Free, Pro or *Business*?", vo: "Free, Pro or Business... which one fits you?", tag: "curious" },
    ],
    beats: [
      { shot: "kinetic", head: "Start small. *Grow later.*", vo: "You can start small, and upgrade only when your business needs it." },
      { shot: "kinetic", eyebrow: "Free", head: "Your store link for *₦0*", vo: "Free gives you your own store link, for zero naira. No card needed." },
      { shot: "kinetic", eyebrow: "Pro", head: "Your own *.com*", vo: "Pro adds your own dot com, discount codes, cart reminders and analytics." },
      { shot: "kinetic", eyebrow: "Business", head: "Room for your *team*", vo: "Business gives room for a big catalogue, and staff accounts for packers, cashiers and managers." },
    ],
  },
];

export const storiesOf = (kind: StoryKind) => STORIES.filter((s) => s.kind === kind);
