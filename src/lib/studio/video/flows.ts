// Phone flows: a phone tapping through Duka screens inside one video scene
// (store → product → cart → checkout → paid…). Each step says where the
// finger taps to move on, on a real button of that screen (render.ts draws
// the screens on a 0–100 grid; a negative y counts up from the bottom).
// Every flow shows something Duka really does (see DUKA_FACTS in copy.ts).

import type { FlowStep, PhoneScreen } from "../types";

export type FlowId = "shop" | "link" | "add" | "track";

interface Hop {
  screen: PhoneScreen;
  /** Where the finger taps on this screen to go to the next one */
  tap?: [number, number];
}

/** Buttons that lead from one screen to the next */
export const NEXT: Partial<Record<PhoneScreen, { to: PhoneScreen; tap: [number, number] }>> = {
  store: { to: "product", tap: [26.75, 106] },
  grid: { to: "product", tap: [26.75, 70] },
  product: { to: "cart", tap: [59.5, -15.5] },
  cart: { to: "checkout", tap: [50, 156.5] },
  checkout: { to: "paid", tap: [50, 178.5] },
  paid: { to: "track", tap: [50, 164] },
  add: { to: "grid", tap: [50, 162.5] },
  chat: { to: "store", tap: [72, 71] },
};

export interface Flow {
  id: FlowId;
  hops: Hop[];
  /** Headline choices (they describe the flow) */
  heads: string[];
  /** What the voice says over it */
  vo: string;
}

const hops = (...screens: PhoneScreen[]): Hop[] => screens.map((screen, i) => ({ screen, tap: i < screens.length - 1 ? NEXT[screen]?.tap : undefined }));

export const FLOWS: Flow[] = [
  {
    id: "shop",
    hops: hops("store", "product", "cart", "checkout", "paid"),
    heads: ["Customers *shop* your store", "From browsing to *paid*", "This is how customers *buy*"],
    vo: "Customers open your store, pick a product, add it to cart and pay with Duka Pay.",
  },
  {
    id: "link",
    hops: hops("chat", "store", "product", "cart"),
    heads: ["Share your *link* on WhatsApp", "One link. *Your whole store.*", "Stop typing prices in *DMs*"],
    vo: "Share your store link on WhatsApp. Customers tap it and shop your whole store.",
  },
  {
    id: "add",
    hops: hops("add", "grid", "product"),
    heads: ["Add a product in *a few taps*", "Photo, price, *publish*", "New stock? *Post it fast.*"],
    vo: "Add a photo, a name and a price, then publish. It shows in your store.",
  },
  {
    id: "track",
    hops: hops("checkout", "paid", "track"),
    heads: ["Paid, then *tracked*", "Customers can *track* orders", "No more “where’s my order?”"],
    vo: "Customers pay in your store, then get order updates and can track delivery.",
  },
];

export const flowById = (id: string) => FLOWS.find((f) => f.id === id);

/** Seconds before the first switch, and kept after the last one so it's seen */
const LEAD = 1.3;
const HOLD = 1.4;

/**
 * Times a flow to a scene of `duration` seconds: the first screen shows at
 * once, the rest arrive evenly, and the last one stays up for a moment.
 */
export function timeFlow(screens: Hop[], duration: number): FlowStep[] {
  const n = screens.length;
  const end = Math.max(LEAD + (n - 2) * 0.7, duration - HOLD);
  // One switch: halfway, so both screens get their time
  const at = (i: number) => (n === 2 ? Math.max(LEAD, Math.min(end, duration * 0.5)) : LEAD + ((end - LEAD) * (i - 1)) / (n - 2));
  return screens.map((h, i) => ({
    screen: h.screen,
    at: i === 0 ? 0 : Math.round(at(i) * 100) / 100,
    // The finger taps the screen it's leaving: that's this step's tap
    tap: i > 0 ? screens[i - 1].tap : undefined,
  }));
}

/** The flow for a single how-to step: its screen, then a tap through to the next one */
export function stepHops(screen: PhoneScreen): Hop[] {
  const next = NEXT[screen];
  return next ? [{ screen, tap: next.tap }, { screen: next.to }] : [{ screen }];
}

/** A flow timed for one scene length, re-timed for another */
export const retimeFlow = (steps: FlowStep[], duration: number): FlowStep[] =>
  timeFlow(steps.map((st, i) => ({ screen: st.screen, tap: steps[i + 1]?.tap })), duration);
