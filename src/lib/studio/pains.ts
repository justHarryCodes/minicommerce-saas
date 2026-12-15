// Pain-point selling: the seller headaches Duka solves. Videos and posters
// sell the solution (the outcome the vendor wants), then point to Duka as
// the way there; they never lead with a feature list.
//
// Every pain follows the same arc:
//   hook  → the headache, in the vendor's own words
//   cost  → what it costs them (time, sales, trust, money)
//   turn  → the outcome they want, said plainly
//   show  → Duka doing it, on the phone
//
// Rules for the words:
//  - `head` is what's on screen: short (about 6 words at most). The voice
//    carries the detail, so screens stay clean.
//  - `vo` is what the brand voice says: clear, plain English for any phone speaker.
//    Use "..." for a natural pause and at most one CAPS word for stress.
//  - `tag` is an Eleven v3 delivery cue ([sighs], [warmly]…). It shapes how
//    the line is read and is never shown or captioned. Use sparingly.
//  - Only facts from DUKA_FACTS (copy.ts): no invented numbers, customers,
//    testimonials, real store names, discounts or results.

import type { CategoryId } from "./posts";

/** Eleven v3 delivery cues used in scripts */
export type VoiceTag = "sighs" | "warmly" | "curious" | "excited" | "frustrated" | "cheerfully" | "nervously";

export interface Line {
  head: string;
  vo: string;
  tag?: VoiceTag;
  eyebrow?: string;
}

/** Duka doing it: a phone tapping through the app, the vendor's alerts, or big words */
export type ShowBeat = (Line & { shot: "flow"; flow: "shop" | "link" | "add" | "track" }) | (Line & { shot: "storm" }) | (Line & { shot: "kinetic" });

export interface Pain {
  id: string;
  /** Short name for pickers */
  name: string;
  hooks: Line[];
  cost: [Line, Line];
  turn: Line;
  show: [ShowBeat, ShowBeat];
  /** A one-line version for the end of a combined video */
  fix: Line;
  /** The poster version: a short headline and one short line under it */
  poster: { headline: string; body: string; eyebrow?: string };
  /** Poster categories this pain suits best */
  cats: CategoryId[];
}

export const PAINS: Pain[] = [
  {
    id: "how-much",
    name: "“How much?” all day",
    hooks: [
      { head: "*“How much?”* Again?", vo: "How much? How much? How much?", tag: "sighs" },
      { head: "Tired of *price DMs*?", vo: "Tired of answering price questions in your DMs all day?", tag: "sighs" },
    ],
    cost: [
      { head: "Price. Size. Colour. *Repeat.*", vo: "Price, size, colour, delivery... the same questions, over and over." },
      { head: "While buyers *move on*", vo: "And while you type, the customer who was ready to buy... moves on." },
    ],
    turn: { head: "Let your store *answer*", vo: "What if every price, size and photo was already there, in one link?", tag: "warmly" },
    show: [
      { shot: "flow", flow: "link", head: "Send *one link*", vo: "With a free Duka store, you send one link. Your whole catalogue, with prices." },
      { shot: "flow", flow: "shop", head: "They pick. They *pay.*", vo: "Customers browse, pick what they want and pay, with no back and forth." },
    ],
    fix: { head: "One link, *every price*", vo: "One store link answers every price question for you." },
    poster: { headline: "Stop answering *“how much?”*", body: "One link. Every price." },
    cats: ["pain", "relatable", "marketing", "ads", "tips"],
  },
  {
    id: "proof",
    name: "Chasing proof of payment",
    hooks: [
      { head: "“I don pay. *Check am.*”", vo: "I've paid. Please check your account.", tag: "sighs" },
      { head: "Still chasing *proof of payment*?", vo: "Still asking customers to send proof of payment?" },
    ],
    cost: [
      { head: "Screenshots can be *faked*", vo: "You refresh your bank app again and again... and a screenshot can be faked." },
      { head: "Goods out. *Money?*", vo: "Send the goods too early, and you might never see that money." },
    ],
    turn: { head: "Know you're *paid*", vo: "Imagine knowing, for sure, the moment a customer pays.", tag: "warmly" },
    show: [
      { shot: "flow", flow: "shop", head: "Paid and *confirmed*", vo: "With Duka Pay, every payment is confirmed automatically. It's secured by Paystack." },
      { shot: "storm", head: "Paid out *next working day*", vo: "And your money lands in your bank account the next working day." },
    ],
    fix: { head: "Payments *confirmed for you*", vo: "Duka Pay confirms every payment for you. No more proof of payment." },
    poster: { headline: "Stop chasing *proof of payment*", body: "Payments confirmed for you." },
    cats: ["pain", "relatable", "features", "products", "learn", "ads"],
  },
  {
    id: "lost-orders",
    name: "Orders lost in chats",
    hooks: [
      { head: "Who ordered *what* again?", vo: "Wait... who ordered what again?", tag: "nervously" },
      { head: "Orders lost in *the chats*?", vo: "Are your orders buried somewhere in your chats?" },
    ],
    cost: [
      { head: "Scroll. Scroll. *Scroll.*", vo: "You scroll through WhatsApp, Instagram and your notes, looking for one order." },
      { head: "Miss one. *Lose a customer.*", vo: "Miss one order, and that customer may not come back." },
    ],
    turn: { head: "Every order, *one place*", vo: "Now picture every order in one place, the moment it comes in.", tag: "warmly" },
    show: [
      { shot: "storm", head: "Orders, *as they land*", vo: "Duka puts every order and payment in your dashboard and the Duka Vendors app." },
      { shot: "flow", flow: "track", head: "Customers *kept posted*", vo: "And customers get updates when their order is confirmed, shipped and delivered." },
    ],
    fix: { head: "Every order, *one dashboard*", vo: "Every order lands in one dashboard, not ten different chats." },
    poster: { headline: "Orders lost in *your chats*?", body: "Every order in one dashboard." },
    cats: ["pain", "relatable", "biz", "features", "tips"],
  },
  {
    id: "asleep",
    name: "Missed sales while offline",
    hooks: [
      { head: "A buyer at *midnight*", vo: "A customer messaged you at midnight... and you were asleep." },
      { head: "You slept. *They bought elsewhere.*", vo: "You went to sleep... and they bought from someone else.", tag: "sighs" },
    ],
    cost: [
      { head: "By morning, *they're gone*", vo: "By the time you reply in the morning, they've already bought elsewhere." },
      { head: "You can't be *online 24/7*", vo: "And you can't stay online all day and all night." },
    ],
    turn: { head: "Your store *never sleeps*", vo: "So let your store take orders, even while you sleep.", tag: "warmly" },
    show: [
      { shot: "flow", flow: "shop", head: "Open *24/7*", vo: "Your Duka store is open all day, every day. Customers order and pay on their own." },
      { shot: "flow", flow: "link", head: "Shop *inside WhatsApp*", vo: "And the WhatsApp shop bot lets them browse and check out right inside WhatsApp." },
    ],
    fix: { head: "Sell while you *sleep*", vo: "Your store and WhatsApp shop bot take orders, day and night." },
    poster: { headline: "Sell while you *sleep*", body: "Your store takes orders 24/7." },
    cats: ["pain", "marketing", "relatable", "ads", "products", "awareness"],
  },
  {
    id: "stock",
    name: "“Is it still available?”",
    hooks: [
      { head: "*“Is it still available?”*", vo: "Is it still available?", tag: "sighs" },
      { head: "Sold what you *don't have*?", vo: "Ever sold something... then found out it was finished?" },
    ],
    cost: [
      { head: "Count. Check. *Recount.*", vo: "You count stock by hand, check the shelf, then count again." },
      { head: "Then *say sorry*", vo: "And when you oversell, you're the one saying sorry." },
    ],
    turn: { head: "Stock that *counts itself*", vo: "What if your stock kept count by itself?", tag: "curious" },
    show: [
      { shot: "flow", flow: "add", head: "Add it *once*", vo: "On Duka, you add a product once, with its price and how many you have." },
      { shot: "storm", head: "Low stock? *You'll know.*", vo: "Every sale updates your stock, and low-stock alerts tell you when to restock." },
    ],
    fix: { head: "Stock that *updates itself*", vo: "Stock updates itself with every sale, and alerts you when it's low." },
    poster: { headline: "*“Is it still available?”*", body: "Stock that updates itself." },
    cats: ["pain", "relatable", "biz", "features", "demo"],
  },
  {
    id: "legit",
    name: "“Are you legit?”",
    hooks: [
      { head: "*“Are you legit?”*", vo: "Are you legit? Your customers are asking." },
      { head: "Buyers scared of *scams*?", vo: "Your customers have heard the scam stories too." },
    ],
    cost: [
      { head: "They like it. *They don't buy.*", vo: "They like your products... but they don't trust sending money to a stranger." },
      { head: "A page isn't *enough*", vo: "A page and an account number don't always look trustworthy." },
    ],
    turn: { head: "Look like a *real business*", vo: "Give them a real store to buy from.", tag: "warmly" },
    show: [
      { shot: "flow", flow: "shop", head: "A store they *trust*", vo: "A Duka store looks professional on any phone, with secure checkout by Paystack." },
      { shot: "kinetic", head: "Get the *verified* badge", vo: "And you can earn a verified-seller badge, so customers know you're the real deal." },
    ],
    fix: { head: "A store that *looks legit*", vo: "A professional store and secure checkout build trust before they pay." },
    poster: { headline: "*“Are you legit?”*", body: "Show them a real store." },
    cats: ["pain", "culture", "learn", "marketing", "powered", "awareness"],
  },
  {
    id: "where-order",
    name: "“Where is my order?”",
    hooks: [
      { head: "*“Where is my order?”*", vo: "Hello... where is my order?", tag: "sighs" },
      { head: "Delivery calls *all day*?", vo: "Is your phone ringing all day with where-is-my-order calls?" },
    ],
    cost: [
      { head: "Call. Text. *Call again.*", vo: "You call the rider, text the customer, then call the rider again." },
      { head: "Less time to *sell*", vo: "Every hour on calls is an hour you're not selling." },
    ],
    turn: { head: "Customers *just know*", vo: "Now imagine your customers just... knew.", tag: "warmly" },
    show: [
      { shot: "flow", flow: "track", head: "Updates, *automatically*", vo: "Duka sends order updates when it's confirmed, shipped and delivered." },
      { shot: "storm", head: "Receipts *sent for you*", vo: "Every order gets a receipt, and you see it all in your dashboard." },
    ],
    fix: { head: "Order updates, *sent for you*", vo: "Customers get order updates automatically, so the calls stop." },
    poster: { headline: "*“Where is my order?”*", body: "Order updates, sent for you." },
    cats: ["pain", "relatable", "features", "biz", "culture"],
  },
  {
    id: "website-cost",
    name: "“A website is too expensive”",
    hooks: [
      { head: "A website? *Too expensive.*", vo: "You think a website is too expensive for your business?" },
      { head: "Waiting to *afford a website*?", vo: "Still waiting until you can afford a website?" },
    ],
    cost: [
      { head: "Developers. Hosting. *Wahala.*", vo: "Developers, hosting, payments... it all sounds like a lot." },
      { head: "Meanwhile, *you wait*", vo: "Meanwhile, you're stuck selling in DMs, and your growth waits too." },
    ],
    turn: { head: "Start *today*. Free.", vo: "What if you could open a real online store today... for free?", tag: "excited" },
    show: [
      { shot: "flow", flow: "add", head: "Add your *products*", vo: "On Duka, you sign up free, with no card, and add your products from your phone." },
      { shot: "flow", flow: "link", head: "Share your *link*", vo: "You get your own store link to share on WhatsApp, Instagram and TikTok." },
    ],
    fix: { head: "Your store for *₦0*", vo: "Your own online store link, free to start, no card needed." },
    poster: { headline: "A website? *Start free.*", body: "Your own store link for ₦0." },
    cats: ["pain", "promo", "founder", "onboarding", "marketing", "ads", "niches"],
  },
  {
    id: "records",
    name: "No idea what you made",
    hooks: [
      { head: "What did you *really* make?", vo: "Quick question... how much did you really make this month?", tag: "curious" },
      { head: "Sales in a *notebook*?", vo: "Are your sales still in a notebook somewhere?" },
    ],
    cost: [
      { head: "Guess. *Hope.*", vo: "Without records, you're guessing what sells and hoping the numbers add up." },
      { head: "Hard to grow *blind*", vo: "And it's hard to grow a business you can't see." },
    ],
    turn: { head: "See your business *clearly*", vo: "Now picture your orders and revenue, live, on your phone.", tag: "warmly" },
    show: [
      { shot: "storm", head: "Live orders and *revenue*", vo: "The Duka dashboard shows live orders and revenue, and stock updates itself." },
      { shot: "flow", flow: "shop", head: "A receipt for *every order*", vo: "Every order comes with a receipt, so your records keep themselves." },
    ],
    fix: { head: "Your numbers, *live*", vo: "Live orders and revenue, right on your dashboard." },
    poster: { headline: "Sales in a *notebook*?", body: "Live orders and revenue on your phone." },
    cats: ["pain", "biz", "learn", "founder", "features"],
  },
  {
    id: "status",
    name: "Reposting on status",
    hooks: [
      { head: "Same photos. *Again?*", vo: "Posting the same product photos on your status... again?", tag: "sighs" },
      { head: "Status *disappears*", vo: "Your WhatsApp status disappears in a day. Your products shouldn't." },
    ],
    cost: [
      { head: "Repost. Re-price. *Repeat.*", vo: "Every day you repost, re-explain and re-price, just to stay seen." },
      { head: "Last week's post? *Gone.*", vo: "And customers can't find what you posted last week." },
    ],
    turn: { head: "One link. *Always open.*", vo: "Put everything in one place that never disappears.", tag: "warmly" },
    show: [
      { shot: "flow", flow: "link", head: "Share *one link*", vo: "Share a product link from your Duka store on WhatsApp or Instagram, and it shows a picture card with the price." },
      { shot: "flow", flow: "shop", head: "Shop *any time*", vo: "Customers tap it and shop your whole store, any time." },
    ],
    fix: { head: "A store that *stays up*", vo: "One store link that's always open, with every product in it." },
    poster: { headline: "Stop reposting *your status*", body: "One store link. Always open." },
    cats: ["pain", "relatable", "tips", "marketing", "niches"],
  },
  {
    id: "pay-options",
    name: "Losing buyers at payment",
    hooks: [
      { head: "*“Can I pay on delivery?”*", vo: "Can I pay on delivery?" },
      { head: "Losing buyers at *payment*?", vo: "Losing customers right at the payment part?" },
    ],
    cost: [
      { head: "Everyone pays *differently*", vo: "Some customers want card, some want transfer, some only pay on delivery." },
      { head: "One option. *Fewer sales.*", vo: "Give them only one way to pay, and some of them walk away." },
    ],
    turn: { head: "Let them pay *their way*", vo: "So let every customer pay the way they like.", tag: "warmly" },
    show: [
      { shot: "flow", flow: "shop", head: "Card, transfer, *USSD*", vo: "Duka checkout takes card, bank transfer, USSD and pay on delivery." },
      { shot: "storm", head: "Paid out *next working day*", vo: "Duka Pay payments are confirmed for you and paid out the next working day." },
    ],
    fix: { head: "Every way to *pay*", vo: "Card, transfer, USSD or pay on delivery: they choose." },
    poster: { headline: "*“Can I pay on delivery?”*", body: "Card, transfer, USSD or on delivery." },
    cats: ["pain", "features", "products", "sales", "marketing"],
  },
  {
    id: "carts",
    name: "Buyers who vanish",
    hooks: [
      { head: "Added to cart. *Then gone.*", vo: "They added it to cart... and then vanished.", tag: "sighs" },
      { head: "Buyers who *disappear*?", vo: "Customers who say they'll buy, then disappear?" },
    ],
    cost: [
      { head: "You forget. *They forget.*", vo: "You're busy, they're busy, and the sale is forgotten." },
      { head: "A sale *almost* made", vo: "That's money that almost reached you." },
    ],
    turn: { head: "A gentle *reminder*", vo: "What if they got a gentle reminder, without you lifting a finger?", tag: "curious" },
    show: [
      { shot: "kinetic", eyebrow: "On Duka Pro", head: "Cart *reminders*", vo: "On Duka Pro, abandoned-cart reminders bring customers back to finish their order." },
      { shot: "flow", flow: "shop", head: "Back to *checkout*", vo: "They tap back in, pay, and the order lands in your dashboard." },
    ],
    fix: { head: "Cart *reminders*", vo: "On Pro, cart reminders bring buyers back to finish." },
    poster: { headline: "Added to cart. *Then gone?*", body: "Cart reminders on Duka Pro.", eyebrow: "Duka Pro" },
    cats: ["pain", "sales", "promo", "features", "tips"],
  },
];

/** Reassurances that close a video; all true for every vendor */
export const OBJECTIONS: Line[] = [
  { head: "Free to *start*", vo: "And it's free to start. No card needed." },
  { head: "All from your *phone*", vo: "And you run it all from the Duka Vendors app, on your phone." },
  { head: "Every way to *pay*", vo: "Customers can pay by card, transfer, USSD or on delivery." },
  { head: "Simple to *set up*", vo: "Setting up is simple: name your store, add your products, share your link." },
];

/** Harry's photo poses (public/studio/people/harry/<pose>.webp) */
export type Pose = "hello" | "phone" | "sad" | "shocked" | "cheer" | "box" | "unbox" | "sofa";

/**
 * The storyteller: Harry, a made-up sneaker seller (never presented as a
 * real customer). Every "Meet …" story is his, told with his photo poses.
 */
export interface Vendor {
  name: string;
  sells: string;
  she: boolean;
}
export const HARRY: Vendor = { name: "Harry", sells: "sneakers", she: false };
export const VENDORS: Vendor[] = [HARRY];

/**
 * Each pain told about one vendor ({he}, {his}, {him}, {He}, {His}):
 * the problem in their life, what it costs them, and life after their Duka
 * store. Stories are made-up examples ("Meet Harry…"), so a scene can be
 * specific, but every claim about Duka stays true.
 */
const STORY: Record<string, { problem: Line; cost: Line; after: Line; pose: Pose; screen: "store" | "paid" | "orders" | "track" }> = {
  "how-much": {
    problem: { head: "Tired of *“how much?”*", vo: "{He}'s tired of answering how much, in {his} DMs, all day long.", tag: "sighs" },
    cost: { head: "Buyers *move on*", vo: "And while {he} types the same prices again, ready buyers move on." },
    after: { head: "One link. *Every price.*", vo: "Now {he} sends one link, and customers see every price for themselves.", tag: "cheerfully" },
    pose: "cheer",
    screen: "store",
  },
  proof: {
    problem: { head: "Chasing *proof of payment*", vo: "{He} spends hours checking {his} bank app for customers' transfers.", tag: "sighs" },
    cost: { head: "Screenshots can be *faked*", vo: "And sometimes... the screenshot isn't even real." },
    after: { head: "Paid. *Confirmed.*", vo: "Now every payment is confirmed for {him}, and paid out the next working day.", tag: "cheerfully" },
    pose: "cheer",
    screen: "paid",
  },
  "lost-orders": {
    problem: { head: "Orders lost in *the chats*", vo: "{His} orders are scattered across WhatsApp, Instagram and a notebook.", tag: "sighs" },
    cost: { head: "Missed order. *Lost customer.*", vo: "And when {he} misses an order, that customer doesn't come back." },
    after: { head: "Every order, *one place*", vo: "Now every order lands in one dashboard, the moment it comes in.", tag: "cheerfully" },
    pose: "box",
    screen: "orders",
  },
  asleep: {
    problem: { head: "Buyers at *midnight*", vo: "Customers message {him} at midnight... while {he}'s fast asleep." },
    cost: { head: "By morning, *gone*", vo: "By morning, they've bought from someone else.", tag: "sighs" },
    after: { head: "Selling while *asleep*", vo: "Now {his} store takes orders day and night, even while {he} sleeps.", tag: "cheerfully" },
    pose: "sofa",
    screen: "orders",
  },
  stock: {
    problem: { head: "*“Is it still available?”*", vo: "All day, {he} answers the same question: is it still available?", tag: "sighs" },
    cost: { head: "Sold out. *Sold anyway.*", vo: "And when {he} sells something that's finished, {he}'s the one saying sorry." },
    after: { head: "Stock that *counts itself*", vo: "Now {his} stock updates with every sale, and {he} gets an alert when it's low.", tag: "cheerfully" },
    pose: "unbox",
    screen: "orders",
  },
  legit: {
    problem: { head: "*“Are you legit?”*", vo: "Customers love {his} products... but they keep asking if {he}'s legit." },
    cost: { head: "Likes, *no sales*", vo: "So they like, they comment... but they don't pay.", tag: "sighs" },
    after: { head: "Now they *pay*", vo: "Now customers buy from a professional store, with secure checkout.", tag: "cheerfully" },
    pose: "cheer",
    screen: "store",
  },
  "where-order": {
    problem: { head: "*“Where is my order?”*", vo: "{His} phone rings all day: where is my order?", tag: "sighs" },
    cost: { head: "Calls, *not sales*", vo: "{He} spends more time on calls than on selling." },
    after: { head: "Back to *selling*", vo: "Now customers get order updates automatically, so {he} can get back to selling.", tag: "cheerfully" },
    pose: "box",
    screen: "track",
  },
  "website-cost": {
    problem: { head: "Waiting for *a website*", vo: "{He} thinks a website costs too much, so {he}'s still selling in DMs." },
    cost: { head: "Growth *on hold*", vo: "Meanwhile, {his} business is on hold.", tag: "sighs" },
    after: { head: "A real store, *free*", vo: "Now {he} has a real online store, and it was free to start.", tag: "cheerfully" },
    pose: "hello",
    screen: "store",
  },
  records: {
    problem: { head: "Sales in a *notebook*", vo: "{He} keeps {his} sales in a notebook... somewhere." },
    cost: { head: "Guess and *hope*", vo: "So {he} never really knows what {he} made this month.", tag: "sighs" },
    after: { head: "Numbers, *live*", vo: "Now {he} sees live orders and revenue, right on {his} phone.", tag: "cheerfully" },
    pose: "phone",
    screen: "orders",
  },
  status: {
    problem: { head: "20 products on *status*", vo: "{He}'s tired of posting twenty products on {his} status, every single day.", tag: "sighs" },
    cost: { head: "Gone *in a day*", vo: "And by tomorrow... they've all disappeared." },
    after: { head: "One link, *always open*", vo: "Now {he} shares one store link, and customers shop any time.", tag: "cheerfully" },
    pose: "cheer",
    screen: "store",
  },
  "pay-options": {
    problem: { head: "*“Can I pay on delivery?”*", vo: "{His} customers all want to pay in different ways." },
    cost: { head: "No option, *no sale*", vo: "And some of them just walk away.", tag: "sighs" },
    after: { head: "Every way to *pay*", vo: "Now {his} checkout takes card, transfer, USSD and pay on delivery.", tag: "cheerfully" },
    pose: "cheer",
    screen: "paid",
  },
  carts: {
    problem: { head: "Added to cart. *Gone.*", vo: "{His} customers add things to cart... then vanish." },
    cost: { head: "Almost *paid*", vo: "That's money that almost reached {him}.", tag: "sighs" },
    after: { head: "Buyers *come back*", vo: "Now, on Duka Pro, cart reminders bring them back to finish.", tag: "cheerfully" },
    pose: "sofa",
    screen: "paid",
  },
};

/** Fills {he}, {his}, {him}, {name} for one vendor */
export function tell(text: string, v: Vendor): string {
  const w = v.she ? { he: "she", his: "her", him: "her" } : { he: "he", his: "his", him: "him" };
  const cap = (x: string) => x[0].toUpperCase() + x.slice(1);
  return text
    .replace(/\{name\}/g, v.name)
    .replace(/\{He\}/g, cap(w.he))
    .replace(/\{His\}/g, cap(w.his))
    .replace(/\{he\}/g, w.he)
    .replace(/\{his\}/g, w.his)
    .replace(/\{him\}/g, w.him);
}

/** A pain told as one vendor's story */
export function storyOf(p: Pain, v: Vendor = HARRY): { problem: Line; cost: Line; after: Line; pose: Pose; screen: string } {
  const s = STORY[p.id];
  const line = (l: Line): Line => ({ ...l, head: tell(l.head, v), vo: tell(l.vo, v) });
  return { problem: line(s.problem), cost: line(s.cost), after: line(s.after), pose: s.pose, screen: s.screen };
}

export const STORY_PAINS = Object.keys(STORY);

export const painById = (id: string) => PAINS.find((p) => p.id === id);
