// Hand-written video scripts: vendor stories (a real seller headache, then
// Duka), product demos (one feature, shown on the phone) and "get started"
// walkthroughs. Drafted against DUKA_FACTS (copy.ts) only: no invented
// numbers, customers, testimonials, real store names or discounts.
//
// The people in stories (Ada, Tunde, Chioma…) are made-up examples, framed
// as "imagine this" scenes, never as real Duka customers or results.
//
// On-screen words may use a little Pidgin; the voice-over (Liam, the brand
// voice) stays in clear, plain English so it lands on any phone speaker.

export type StoryKind = "story" | "feature" | "start";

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
  hooks: { head: string; vo: string }[];
  beats: StoryBeat[];
}

export const STORIES: StoryScript[] = [
  /* ───────────── vendor stories ───────────── */
  {
    id: "how-much",
    kind: "story",
    hooks: [
      { head: "Customer don ask *“how much?”* again", vo: "How much? How much? If you sell on Instagram, you hear it all day." },
      { head: "*“How much?”* Again and again", vo: "How much? If you sell online, you know this question too well." },
    ],
    beats: [
      { shot: "kinetic", eyebrow: "Imagine this", head: "Ada sells *Ankara dresses*", vo: "Imagine Ada. She sells Ankara dresses, and her DMs never stop." },
      { shot: "kinetic", head: "Price. Size. Colour. *Repeat.*", vo: "Price, size, colour, how to pay. The same questions, all day long." },
      { shot: "flow", flow: "link", head: "Now she sends *one link*", vo: "So she opens a free Duka store. Now she sends one link, with every price, size and photo." },
      { shot: "flow", flow: "shop", head: "Customers order and *pay*", vo: "Customers pick what they want and pay right there. Ada just packs the order." },
    ],
  },
  {
    id: "proof",
    kind: "story",
    hooks: [
      { head: "“I don pay. *Check your account.*”", vo: "I've paid. Check your account. Sound familiar?" },
      { head: "Still chasing *proof of payment*?", vo: "Still asking customers to send proof of payment?" },
    ],
    beats: [
      { shot: "kinetic", head: "Screenshots can be *faked*", vo: "Checking transfers takes time, and a screenshot can be faked." },
      { shot: "flow", flow: "track", head: "Duka Pay confirms it *for you*", vo: "With Duka Pay, payments are confirmed automatically. It's secured by Paystack." },
      { shot: "storm", head: "Paid out *next working day*", vo: "Your money goes to your bank account the next working day. No more chasing proof." },
    ],
  },
  {
    id: "midnight",
    kind: "story",
    hooks: [
      { head: "Your customers shop at *midnight*", vo: "Your customers shop at midnight. Are you awake to reply?" },
      { head: "Missed orders while you *slept*?", vo: "How many orders slip away while you sleep?" },
    ],
    beats: [
      { shot: "kinetic", head: "Your store *doesn’t sleep*", vo: "A Duka store shows your prices and takes orders day and night." },
      { shot: "flow", flow: "link", head: "Shop bot on WhatsApp, *24/7*", vo: "And the WhatsApp shop bot lets customers browse, add to cart and check out inside WhatsApp, 24/7." },
      { shot: "storm", head: "Wake up to *orders*", vo: "In the morning, open your dashboard and see every order that came in." },
    ],
  },
  {
    id: "catalogue",
    kind: "story",
    hooks: [
      { head: "Sending your catalogue *photo by photo*?", vo: "Still sending your catalogue one photo at a time?" },
      { head: "“Send me *all* the pictures”", vo: "Send me all the pictures. Every vendor has heard that one." },
    ],
    beats: [
      { shot: "kinetic", eyebrow: "Imagine this", head: "Tunde sells *gadgets* in Ikeja", vo: "Imagine Tunde. He sells gadgets in Ikeja, and customers all over Nigeria want to see his stock." },
      { shot: "flow", flow: "add", head: "Each product, *added once*", vo: "Now he adds each product once, with photos, price and stock." },
      { shot: "storm", head: "Stock updates *itself*", vo: "When something sells, stock updates itself, and a low-stock alert tells him when to restock." },
    ],
  },
  {
    id: "came-back",
    kind: "story",
    hooks: [
      { head: "“I go get back to you” *…and gone*", vo: "I'll get back to you. And then, nothing." },
      { head: "They added to cart, *then vanished*", vo: "They added it to cart. Then they disappeared." },
    ],
    beats: [
      { shot: "kinetic", head: "Half-done orders *add up*", vo: "Customers get busy and forget. That's an order you almost had." },
      { shot: "kinetic", eyebrow: "On Duka Pro", head: "Duka sends a *reminder*", vo: "On the Duka Pro plan, abandoned-cart reminders bring them back to finish." },
      { shot: "flow", flow: "shop", head: "Back to finish *checkout*", vo: "They pick up where they stopped, and pay." },
    ],
  },
  {
    id: "side-hustle",
    kind: "story",
    hooks: [
      { head: "9 to 5 + *side hustle*?", vo: "Got a nine to five, and a business on the side?" },
      { head: "Selling *after work*?", vo: "Selling after work, replying DMs on your lunch break?" },
    ],
    beats: [
      { shot: "kinetic", eyebrow: "Imagine this", head: "Chioma bakes *after work*", vo: "Imagine Chioma. She works in an office, and bakes cakes after work." },
      { shot: "flow", flow: "shop", head: "Her store sells *while she works*", vo: "Her Duka store shows the menu and takes payment while she's at her desk." },
      { shot: "storm", head: "Orders on her *phone*", vo: "She checks new orders in the Duka Vendors app on her break." },
    ],
  },

  /* ───────────── product demos ───────────── */
  {
    id: "demo-pay",
    kind: "feature",
    hooks: [
      { head: "How *Duka Pay* works", vo: "Here's how Duka Pay works." },
      { head: "Get paid *without the stress*", vo: "Want to get paid without the stress? Watch this." },
    ],
    beats: [
      { shot: "flow", flow: "shop", head: "Card, transfer or *USSD*", vo: "Customers pay in your store by card, bank transfer or USSD. Pay on delivery works too." },
      { shot: "flow", flow: "track", head: "Confirmed *automatically*", vo: "Duka Pay confirms every payment automatically. It's secured by Paystack." },
      { shot: "storm", head: "In your bank *next working day*", vo: "And your payout reaches your bank account the next working day." },
    ],
  },
  {
    id: "demo-whatsapp",
    kind: "feature",
    hooks: [
      { head: "Sell inside *WhatsApp*", vo: "Your customers live on WhatsApp. So should your store." },
      { head: "WhatsApp, but it *sells for you*", vo: "What if WhatsApp could sell for you?" },
    ],
    beats: [
      { shot: "flow", flow: "link", head: "Links with a *picture and price*", vo: "Share a product link on WhatsApp or Instagram, and it shows a picture card with the price." },
      { shot: "kinetic", head: "A shop bot that works *24/7*", vo: "The WhatsApp shop bot lets customers browse, add to cart and check out right inside WhatsApp, any time." },
      { shot: "storm", head: "Every order in *one place*", vo: "Every order lands in your Duka dashboard." },
    ],
  },
  {
    id: "demo-dashboard",
    kind: "feature",
    hooks: [
      { head: "Your business on *one screen*", vo: "Your whole business, on one screen." },
      { head: "Stop running your shop from *memory*", vo: "Still running your business from memory and old chats?" },
    ],
    beats: [
      { shot: "step", icon: "chart", head: "Live orders and *revenue*", text: "See what's selling today", vo: "The Duka dashboard shows live orders and revenue." },
      { shot: "storm", head: "Alerts that *matter*", vo: "New orders, payments and low-stock alerts, the moment they happen." },
      { shot: "kinetic", head: "Customers kept *in the loop*", vo: "Customers get updates when their order is confirmed, shipped and delivered, plus a receipt for every order." },
    ],
  },
  {
    id: "demo-products",
    kind: "feature",
    hooks: [
      { head: "New stock? *Post it in seconds*", vo: "New stock just landed? Here's how fast it goes live." },
      { head: "Add a product *with me*", vo: "Let's add a product to a Duka store." },
    ],
    beats: [
      { shot: "flow", flow: "add", head: "Photo, name, *price*", vo: "Add photos, a name, a price and how many you have. Tap publish." },
      { shot: "kinetic", head: "AI sets up your *categories*", vo: "AI helps set up your store's categories, so customers find things fast." },
      { shot: "kinetic", head: "Found on *Google*", vo: "Your products can show on Google, and your store is listed on Duka Discover." },
    ],
  },
  {
    id: "demo-legit",
    kind: "feature",
    hooks: [
      { head: "Look like a *big brand*", vo: "Want your small business to look like a big brand?" },
      { head: "“Is this vendor *legit*?”", vo: "Is this vendor legit? Your customers are asking." },
    ],
    beats: [
      { shot: "step", icon: "palette", head: "Ready-made *themes*", text: "Professional on any phone", vo: "Pick a ready-made theme, and your store looks professional on any phone." },
      { shot: "kinetic", head: "The *verified* seller badge", vo: "Earn a verified-seller badge, so customers know you're the real deal." },
      { shot: "kinetic", eyebrow: "On Duka Pro", head: "Your own *.com*", vo: "And on the Pro plan, use your own dot com." },
    ],
  },

  /* ───────────── get started ───────────── */
  {
    id: "start-4",
    kind: "start",
    hooks: [
      { head: "Open your online store *today*", vo: "Here's how to open your online store today, for free." },
      { head: "From DMs to a *real store*", vo: "Ready to move from DMs to a real online store? Four steps." },
    ],
    beats: [
      { shot: "step", icon: "sparkles", head: "Sign up *free*", text: "No card needed", vo: "Step one. Sign up at dukanigeria.com. It's free, and no card is needed." },
      { shot: "step", icon: "palette", head: "Name it, pick a *theme*", text: "Your own store link", vo: "Step two. Name your store, get your own store link, and pick a theme." },
      { shot: "step", icon: "bag", head: "Add your *products*", text: "Photos, prices, stock", vo: "Step three. Add your products with photos, prices and stock." },
      { shot: "step", icon: "link", head: "Share your *link*", text: "WhatsApp, Instagram, TikTok", vo: "Step four. Share your link on WhatsApp, Instagram and TikTok. You're open." },
    ],
  },
  {
    id: "start-pay",
    kind: "start",
    hooks: [
      { head: "Set up *Duka Pay*", vo: "Here's how getting paid works on Duka." },
      { head: "How your money *reaches you*", vo: "Where does your money go when a customer pays? Let's see." },
    ],
    beats: [
      { shot: "step", icon: "bank", head: "Add your *bank account*", text: "Where your payouts go", vo: "Step one. Add the bank account your payouts should go to." },
      { shot: "step", icon: "card", head: "Customers *pay*", text: "Card, transfer or USSD", vo: "Step two. Customers pay in your store by card, transfer or USSD." },
      { shot: "step", icon: "check", head: "Confirmed *for you*", text: "Secured by Paystack", vo: "Step three. Duka Pay confirms it automatically. It's secured by Paystack." },
      { shot: "step", icon: "receipt", head: "Paid *next working day*", text: "Straight to your bank", vo: "Step four. Your payout arrives the next working day." },
    ],
  },
  {
    id: "start-order",
    kind: "start",
    hooks: [
      { head: "Your first order: *what next?*", vo: "You just got your first order. Here's what happens next." },
      { head: "Order in! *Now what?*", vo: "Order in. Now what?" },
    ],
    beats: [
      { shot: "step", icon: "bell", head: "The order *comes in*", text: "On your dashboard and app", vo: "Step one. The order shows up on your dashboard and in the Duka Vendors app." },
      { shot: "step", icon: "box", head: "Pack it *up*", text: "Stock updates itself", vo: "Step two. Pack it up. Your stock has already updated itself." },
      { shot: "step", icon: "truck", head: "Send it *out*", text: "Your customer gets updates", vo: "Step three. Send it out. Your customer gets updates as it's shipped and delivered." },
      { shot: "step", icon: "receipt", head: "Receipt *sent*", text: "For every order", vo: "Step four. Every order gets a receipt. Done." },
    ],
  },
  {
    id: "start-plans",
    kind: "start",
    hooks: [
      { head: "Free, Pro or *Business*?", vo: "Free, Pro or Business: which Duka plan is for you?" },
      { head: "Which Duka plan *fits you*?", vo: "Which Duka plan fits your business? Quick guide." },
    ],
    beats: [
      { shot: "kinetic", eyebrow: "Free", head: "Your own store link for *₦0*", vo: "Free gives you your own store link for zero naira. No card needed." },
      { shot: "kinetic", eyebrow: "Pro", head: "Your own *.com*, codes and reminders", vo: "Pro adds your own dot com, discount codes, cart reminders and analytics." },
      { shot: "kinetic", eyebrow: "Business", head: "Big catalogue, *staff accounts*", vo: "Business gives room for a big catalogue, and staff accounts for packers, cashiers and managers." },
    ],
  },
];

export const storiesOf = (kind: StoryKind) => STORIES.filter((s) => s.kind === kind);
