// The poster generator's copy bank: short, true posts about Duka, sorted
// into the categories the marketing team plans content by. Each post says
// what kind of poster it is (its shape) and which clip art suits it; the
// generator picks a layout, palette and decoration around it, so every post
// becomes many different images.
//
// Keep everything true to Duka (see DUKA_FACTS in copy.ts): no invented
// numbers, prices, testimonials or offers.

import type { Content, Step } from "./presets";

export type CategoryId = "marketing" | "promo" | "onboarding" | "tips" | "features" | "seasonal" | "engagement" | "niches" | "awareness" | "learn" | "powered" | "ads" | "sales";

/** What kind of poster a post is; decides which layouts can show it */
export type Shape = "hero" | "list" | "steps" | "stat" | "tip" | "promo" | "question" | "versus";

export interface Category {
  id: CategoryId;
  name: string;
  blurb: string;
  /** Brief for AI-written posts in this category */
  brief: string;
  goal: "awareness" | "signups" | "education" | "promo";
  /** Clip art that suits the category in general */
  clips: string[];
  /** Shapes AI should write for this category */
  shapes: Shape[];
}

export const CATEGORIES: Category[] = [
  { id: "marketing", name: "Marketing", blurb: "Why sell online with Duka", brief: "Persuade Nigerian small business owners to open an online store on Duka. Focus on one clear benefit.", goal: "signups", clips: ["store", "phone", "stall", "rocket"], shapes: ["hero", "list", "stat"] },
  { id: "promo", name: "Promotional", blurb: "Free plan, Pro and Business", brief: "Promote Duka's plans: Free (₦0, no card), Pro (own .com, discount codes, cart reminders, analytics) or Business (big catalogue, staff accounts).", goal: "promo", clips: ["piggy", "globe", "tag", "megaphone"], shapes: ["promo", "hero"] },
  { id: "onboarding", name: "Vendor onboarding", blurb: "Set up and start selling", brief: "Help a new Duka vendor set up their store and get their first orders: practical steps.", goal: "education", clips: ["clipboard", "gear", "store", "phone"], shapes: ["steps", "list", "tip"] },
  { id: "tips", name: "Duka tips", blurb: "Selling tips for vendors", brief: "One practical selling tip for Nigerian online vendors, and how Duka helps with it.", goal: "education", clips: ["bulb", "target", "chart", "phone"], shapes: ["tip", "list"] },
  { id: "features", name: "Features", blurb: "Duka Pay, WhatsApp bot, dashboard…", brief: "Explain one Duka feature and the problem it solves for a vendor.", goal: "awareness", clips: ["card", "chat", "laptop", "bell"], shapes: ["hero", "list", "stat"] },
  { id: "seasonal", name: "Seasonal", blurb: "December, Sallah, Valentine's…", brief: "A seasonal post for Nigerian online vendors (festive season, holidays, salary week) that ties back to selling on Duka.", goal: "promo", clips: ["gift", "heart", "calendar", "sparkles"], shapes: ["hero", "list"] },
  { id: "engagement", name: "Engagement", blurb: "Questions and this-or-that", brief: "A fun, relatable question for Nigerian online sellers that invites comments. No claims.", goal: "awareness", clips: ["chat", "people", "bulb", "star"], shapes: ["question"] },
  { id: "awareness", name: "Awareness", blurb: "What Duka is, for everyone", brief: "Make the general public and shoppers in Nigeria aware of Duka: what it is, and why buying from a Duka store is easy and safe.", goal: "awareness", clips: ["store", "shield", "globe", "naija"], shapes: ["hero", "list", "stat"] },
  { id: "learn", name: "Enlightenment", blurb: "Selling online 101", brief: "Teach Nigerian small business owners one lesson about doing business online (trust, scams, pricing, branding, customer care, records) and how Duka helps.", goal: "education", clips: ["bulb", "clipboard", "shield", "chart"], shapes: ["tip", "list", "steps", "versus"] },
  { id: "powered", name: "Powered by Duka", blurb: "What every Duka store gets", brief: "Show what a store powered by Duka looks like and gets, and invite vendors to share their Duka-powered stores. Never name or invent real stores.", goal: "signups", clips: ["store", "seal", "star", "phone"], shapes: ["hero", "list", "question"] },
  { id: "ads", name: "Ad posters", blurb: "Short, punchy ads", brief: "A short, punchy ad for Duka: one hook, one benefit, one call to action. For paid ads on Instagram, TikTok and X.", goal: "signups", clips: ["rocket", "megaphone", "store", "phone"], shapes: ["hero", "promo", "stat"] },
  { id: "sales", name: "Sales & discounts", blurb: "Help vendors run their own sales", brief: "Help vendors run their own sales and promotions on Duka (discount codes on Pro, bundles, flash sales, festive deals). Never claim a discount from Duka itself.", goal: "promo", clips: ["tag", "coupon", "gift", "megaphone"], shapes: ["promo", "hero", "list", "tip"] },
  { id: "niches", name: "Who it's for", blurb: "Fashion, food, beauty, gadgets…", brief: "Show one kind of Nigerian business (fashion, food, beauty, gadgets, home, services) how Duka helps them sell online.", goal: "signups", clips: ["dress", "jollof", "beauty", "headphones"], shapes: ["hero", "list"] },
];

export const categoryById = (id: string) => CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[0];

export interface Post extends Partial<Omit<Content, "steps">> {
  id: string;
  cat: CategoryId;
  shape: Shape;
  steps?: Step[];
  clips: string[];
}

/** Calls to action, all true for any post */
export const CTAS = ["Start free", "Open your store", "Create your free store", "Get your store link", "Try Duka free", "Start selling"];

/** Feature chips for tapes and marquees */
export const CHIPS = ["FREE STORE LINK", "DUKA PAY", "WHATSAPP SHOP BOT", "NEXT-DAY PAYOUTS", "PAY ON DELIVERY", "USSD & TRANSFER", "AUTO RECEIPTS", "LOW-STOCK ALERTS", "YOUR OWN .COM", "LIVE DASHBOARD"];

const P = (cat: CategoryId, list: Omit<Post, "cat" | "id">[]): Post[] => list.map((p, i) => ({ ...p, cat, id: `${cat}-${i + 1}` }));

export const POSTS: Post[] = [
  ...P("marketing", [
    { shape: "hero", eyebrow: "For Nigerian sellers", headline: "Your business deserves a *real* online store", body: "Create yours on Duka for free. Share one link and take orders and payments in one place.", clips: ["store", "phone"] },
    { shape: "hero", headline: "Stop selling in the *DMs*", body: "Give customers a store they can browse, order and pay from, without 50 “how much?” messages.", clips: ["chat", "phone"] },
    { shape: "list", eyebrow: "All in one place", headline: "Everything you need to *sell online*", points: ["Your own store link", "Card, transfer, USSD & pay on delivery", "Orders and stock in one dashboard", "A WhatsApp shop bot, 24/7"], clips: ["laptop", "store"] },
    { shape: "hero", headline: "One link. *Your whole shop.*", body: "yourbrand.dukanigeria.com: put it in your bio and let customers shop any time.", clips: ["phone", "globe"] },
    { shape: "stat", eyebrow: "Free plan", stat: "₦0", statLabel: "to open your store", body: "No card needed. Upgrade only when you're ready.", clips: ["piggy", "store"] },
    { shape: "hero", headline: "Sell while you *sleep*", body: "Your Duka store and WhatsApp shop bot take orders 24/7, even when you're offline.", clips: ["moon", "bot"] },
    { shape: "versus", headline: "DMs vs a *Duka store*", titleA: "Selling in DMs", titleB: "Selling on Duka", cons: ["Endless “how much?”", "Chasing proof of payment", "Orders lost in chats"], points: ["Prices on every product", "Payments confirmed for you", "Every order in your dashboard"], clips: ["chat", "store"] },
    { shape: "hero", headline: "Look like a *big brand*. Start like a small one.", body: "Ready-made themes make your store look professional on any phone. Free to start.", clips: ["sparkles", "phone"] },
    { shape: "list", headline: "Why vendors choose *Duka*", points: ["A free store link", "Customers pay the way they like", "Payouts the next working day", "Automatic receipts and order updates"], clips: ["rocket", "store"] },
    { shape: "hero", headline: "From *Instagram page* to online store", body: "Turn followers into customers with a store link they can shop from directly.", clips: ["phone", "people"] },
    { shape: "hero", eyebrow: "Proudly Naija", headline: "Made for Nigerian *small businesses*", body: "Fashion, food, beauty, gadgets, home goods, services: if you sell it, Duka can carry it.", clips: ["naija", "stall"] },
    { shape: "stat", stat: "24/7", statLabel: "your store stays open", body: "Customers can browse, order and pay any time, even at 2am.", clips: ["clock", "moon"] },
    { shape: "hero", headline: "Customers *trust* stores, not screenshots", body: "Give them a proper checkout secured by Paystack, with a receipt for every order.", clips: ["shield", "receipt"] },
    { shape: "hero", headline: "Your market stall, now *online*", body: "Same hustle, bigger reach. Open your free Duka store today.", clips: ["stall", "phone"] },
    { shape: "stat", stat: "1 link", statLabel: "for your whole catalogue", body: "Share it on WhatsApp, Instagram, TikTok and X.", clips: ["phone", "megaphone"] },
    { shape: "hero", headline: "Your customers want to *pay online*", body: "Give them card, transfer, USSD and pay on delivery. Free on Duka.", clips: ["card", "people"] },
    { shape: "hero", headline: "Stop losing orders in *chats*", body: "Every Duka order lands in one dashboard, with the customer's details.", clips: ["chat", "laptop"] },
    { shape: "hero", eyebrow: "Grow", headline: "Ready to *grow* your business?", body: "Start free on Duka, then add your own .com and analytics with Pro.", clips: ["chart", "rocket"] },
    { shape: "list", headline: "Selling online *without Duka*", points: ["Answering “how much?” all day", "Checking every transfer", "Writing receipts by hand", "Forgetting who ordered what"], clips: ["chat", "clipboard"] },
    { shape: "hero", eyebrow: "Professional", headline: "Look *legit* from day one", body: "A real store, real checkout and receipts. Customers can tell.", clips: ["seal", "store"] },
    { shape: "hero", headline: "Your products deserve a *home*", body: "Give them a proper store, not a pile of screenshots.", clips: ["store", "heart"] },
  ]),
  ...P("promo", [
    { shape: "promo", badge: "FREE", statLabel: "to start", headline: "Open your online store for *₦0*", body: "No card needed. Get your own store link today.", points: ["Your own store link", "Card, transfer & USSD checkout", "Looks great on any phone"], clips: ["store", "piggy"] },
    { shape: "promo", badge: "PRO", statLabel: "plan", headline: "Get your own *.com* with Duka Pro", body: "Plus discount codes, cart reminders and analytics to grow faster.", points: ["Your own .com", "Discount codes", "Cart reminders", "Analytics"], clips: ["globe", "chart"] },
    { shape: "promo", badge: "₦0", statLabel: "no card", headline: "Start free. Upgrade *when you're ready*.", body: "Free, Pro and Business plans grow with your business.", clips: ["rocket", "piggy"] },
    { shape: "hero", headline: "Your store link is *waiting*", body: "Claim yourbrand.dukanigeria.com and start selling.", clips: ["globe", "store"] },
    { shape: "promo", badge: "BIZ", statLabel: "plan", headline: "Big catalogue? Meet *Duka Business*", body: "Room for a large catalogue and staff accounts for packers, cashiers and managers.", points: ["Large catalogues", "Staff accounts", "Everything in Pro"], clips: ["people", "box"] },
    { shape: "hero", headline: "Sign up today. *Sell* today.", body: "Create your free store, add products and share your link.", clips: ["rocket", "phone"] },
    { shape: "promo", badge: "FREE", statLabel: "store", headline: "No developer. No website builder. *No stress.*", body: "Duka gives you a ready-made store. Just add your products.", clips: ["sparkles", "laptop"] },
    { shape: "list", eyebrow: "Free plan", headline: "What you get for *₦0*", points: ["Your own store link", "Products, prices and stock", "Orders in one dashboard", "No card needed to start"], clips: ["piggy", "store"] },
    { shape: "promo", badge: "%", statLabel: "codes", headline: "Run your own *sales* with discount codes", body: "On Duka Pro, create codes for your customers in a few taps.", clips: ["coupon", "tag"] },
    { shape: "hero", headline: "Tell your customers: *we're online!*", body: "Open your Duka store and share the link everywhere.", clips: ["megaphone", "store"] },
    { shape: "promo", badge: "₦0", statLabel: "to start", headline: "A *professional* store, free to start", body: "A real store with checkout, receipts and order updates.", clips: ["store", "receipt"] },
    { shape: "hero", eyebrow: "Duka Vendors app", headline: "Your store, in your *pocket*", body: "Manage products and orders from your phone, anywhere.", cta: "Get the app", clips: ["phone", "bell"] },
  ]),
  ...P("onboarding", [
    { shape: "steps", eyebrow: "Getting started", headline: "Open your store in *4 steps*", steps: [{ title: "Sign up free", text: "No card needed", icon: "users" }, { title: "Name your store", text: "Get your own store link", icon: "store" }, { title: "Add products", text: "Photos, prices and stock", icon: "bag" }, { title: "Share your link", text: "WhatsApp, Instagram, TikTok", icon: "send" }], clips: ["clipboard", "store"] },
    { shape: "list", eyebrow: "Week one", headline: "Your *first week* on Duka", points: ["Add your best sellers first", "Write clear prices and sizes", "Put your link in your bio", "Share on WhatsApp status daily"], clips: ["clipboard", "calendar"] },
    { shape: "steps", eyebrow: "Duka Pay", headline: "How customers *pay* you", steps: [{ title: "Customer checks out", text: "Card, transfer, USSD or pay on delivery", icon: "cart" }, { title: "Payment confirmed", text: "Duka Pay, secured by Paystack", icon: "shield" }, { title: "You get paid", text: "Payout the next working day", icon: "bank" }], clips: ["card", "bank"] },
    { shape: "hero", eyebrow: "Welcome to Duka", headline: "Let's set up your *store*", body: "Add your logo, pick a theme and list your best sellers first.", cta: "Set up my store", clips: ["store", "sparkles"] },
    { shape: "steps", headline: "Add your first *product*", steps: [{ title: "Take a clear photo", text: "Daylight, plain background", icon: "phone" }, { title: "Set price and stock", text: "Stock updates as orders come in", icon: "tag" }, { title: "Describe it", text: "Sizes, colours, delivery", icon: "receipt" }, { title: "Publish and share", text: "Your link does the rest", icon: "send" }], clips: ["phone", "bag"] },
    { shape: "tip", eyebrow: "Setup tip", headline: "Let *AI* set up your categories", body: "Duka's AI helps organise your store so customers find things fast.", clips: ["bot", "gear"] },
    { shape: "list", eyebrow: "Checklist", headline: "Before you *share your link*", points: ["Logo and store name set", "Every product has a photo and price", "Delivery info is clear", "Payment options switched on"], clips: ["clipboard", "qr"] },
    { shape: "hero", eyebrow: "New vendor?", headline: "You're in the *right place*", body: "Your free store link, checkout and dashboard are ready when you are.", clips: ["people", "store"] },
    { shape: "steps", headline: "From order to *delivery*", steps: [{ title: "New order alert", text: "You see it right away", icon: "bell" }, { title: "Confirm and pack", text: "Stock updates itself", icon: "box" }, { title: "Mark as shipped", text: "Your customer gets an update", icon: "truck" }, { title: "Delivered", text: "Receipt already sent", icon: "check" }], clips: ["okada", "box"] },
    { shape: "hero", eyebrow: "Stand out", headline: "Earn the *verified* seller badge", body: "Verified sellers stand out on Duka Discover, so customers shop with confidence.", clips: ["seal", "store"] },
    { shape: "steps", headline: "Share your store *everywhere*", steps: [{ title: "Instagram bio", text: "Link in bio, always", icon: "link" }, { title: "WhatsApp status", text: "A product a day", icon: "whatsapp" }, { title: "TikTok profile", text: "Videos that point to your store", icon: "phone" }, { title: "Flyers with a QR code", text: "For your shop and market", icon: "qr" }], clips: ["megaphone", "qr"] },
    { shape: "tip", eyebrow: "Setup tip", headline: "Turn on *low-stock alerts*", body: "Duka tells you when a product is running out, so you restock in time.", clips: ["bell", "box"] },
  ]),
  ...P("tips", [
    { shape: "tip", headline: "Good photos *sell*", body: "Shoot in daylight on a plain background. Show the product from 2 or 3 angles.", clips: ["phone", "sparkles"] },
    { shape: "tip", headline: "Always show the *price*", body: "Customers who can see the price can order straight away. No more “DM for price”.", clips: ["tag", "chat"] },
    { shape: "tip", headline: "Reply *fast*", body: "Answer questions quickly, or let the WhatsApp shop bot do it for you, 24/7.", clips: ["chat", "clock"] },
    { shape: "tip", headline: "Post your link *every day*", body: "Share one product and your store link on WhatsApp status daily.", clips: ["megaphone", "phone"] },
    { shape: "tip", headline: "Be clear about *delivery*", body: "State delivery areas, fees and timelines on every product.", clips: ["okada", "pin"] },
    { shape: "list", headline: "5 ways to get your *first orders*", points: ["Tell friends and family", "Post on WhatsApp status", "Put your link in your bio", "Run a launch discount", "Ask happy buyers to share"], clips: ["rocket", "target"] },
    { shape: "tip", headline: "Name products the way customers *search*", body: "“Ankara wrap dress, size 12” beats “New stock”. Your products can show on Google.", clips: ["search", "dress"] },
    { shape: "tip", headline: "Bring back *abandoned carts*", body: "Cart reminders on Duka Pro nudge customers to finish their order.", clips: ["cart", "bell"] },
    { shape: "tip", headline: "Restock your *best sellers* first", body: "Check your dashboard to see what's selling, then stock up.", clips: ["chart", "box"] },
    { shape: "tip", headline: "Use *pay on delivery* wisely", body: "It wins trust with new customers. Confirm the address before you dispatch.", clips: ["money", "okada"] },
    { shape: "tip", headline: "Make customers come *back*", body: "Say thank you, then share new arrivals with past buyers.", clips: ["heart", "people"] },
    { shape: "list", headline: "A great product listing has", points: ["A clear photo", "An honest title", "The price and sizes", "Delivery details"], clips: ["clipboard", "bag"] },
    { shape: "tip", headline: "Tell your *story*", body: "People love buying from people. Share who you are and why you started.", clips: ["people", "heart"] },
    { shape: "tip", headline: "Bundle and *sell more*", body: "Offer sets, like a dress and a bag together, to raise your average order.", clips: ["gift", "bag"] },
    { shape: "stat", eyebrow: "Duka tip", stat: "2–3", statLabel: "photos per product", body: "Front, back and a close-up help customers buy with confidence.", clips: ["phone", "sparkles"] },
    { shape: "tip", headline: "Price with *profit* in mind", body: "Add up cost, packaging and delivery before you set a price.", clips: ["money", "chart"] },
  ]),
  ...P("features", [
    { shape: "hero", eyebrow: "Duka Pay", headline: "No more *“send proof of payment”*", body: "Duka Pay confirms payments automatically, secured by Paystack.", clips: ["card", "shield"] },
    { shape: "stat", eyebrow: "Duka Pay", stat: "Next day", statLabel: "payouts to your bank", body: "Duka Pay payouts land the next working day.", clips: ["bank", "wallet"] },
    { shape: "hero", eyebrow: "WhatsApp shop bot", headline: "Customers shop *inside WhatsApp*", body: "They browse, add to cart and check out in the chat, 24/7.", clips: ["chat", "bot"] },
    { shape: "list", eyebrow: "Automations", headline: "Automations that *work for you*", points: ["Abandoned-cart reminders", "Order updates: confirmed, shipped, delivered", "A receipt for every order", "Low-stock alerts"], clips: ["gear", "bell"] },
    { shape: "hero", eyebrow: "Dashboard", headline: "See your *sales* as they happen", body: "Live orders and revenue in one place. Stock updates itself.", clips: ["laptop", "chart"] },
    { shape: "hero", eyebrow: "Get found", headline: "Show up on *Google*", body: "Your products can appear in search, and your store is listed on Duka Discover.", clips: ["search", "globe"] },
    { shape: "list", eyebrow: "Checkout", headline: "Let customers pay *their way*", points: ["Card", "Bank transfer", "USSD", "Pay on delivery"], clips: ["card", "money"] },
    { shape: "hero", headline: "Links that *sell* themselves", body: "Product links shared on WhatsApp and Instagram show a picture card with the price.", clips: ["phone", "chat"] },
    { shape: "hero", eyebrow: "Duka Vendors app", headline: "Run your store from your *phone*", body: "Add products, manage orders and get alerts on the go.", clips: ["phone", "bell"] },
    { shape: "hero", eyebrow: "Duka Business", headline: "Bring your *team* along", body: "Packers, cashiers and managers get their own staff accounts.", clips: ["people", "box"] },
    { shape: "hero", eyebrow: "Bookings", headline: "Sell *services* too", body: "Hair, makeup, tailoring, repairs: take bookings right from your store.", clips: ["service", "calendar"] },
    { shape: "hero", eyebrow: "Themes", headline: "Looks good on *any phone*", body: "Pick a ready-made theme and make it yours.", clips: ["sparkles", "phone"] },
    { shape: "stat", eyebrow: "Checkout", stat: "4 ways", statLabel: "customers can pay you", body: "Card, transfer, USSD and pay on delivery.", clips: ["card", "money"] },
    { shape: "hero", eyebrow: "Receipts", headline: "Receipts, sent *automatically*", body: "Every order gets a receipt, so your customers always have proof.", clips: ["receipt", "bell"] },
    { shape: "hero", eyebrow: "Order updates", headline: "Customers *always know* where their order is", body: "Duka sends updates when an order is confirmed, shipped and delivered.", clips: ["okada", "bell"] },
    { shape: "hero", eyebrow: "Stock", headline: "Stock that *updates itself*", body: "Every order takes stock down, and low-stock alerts tell you when to restock.", clips: ["box", "bell"] },
    { shape: "hero", eyebrow: "AI setup", headline: "Let *AI* organise your store", body: "Duka's AI helps set up your categories so customers find things fast.", clips: ["bot", "sparkles"] },
    { shape: "hero", eyebrow: "Duka Pro", headline: "Know what's *working*", body: "Analytics on Duka Pro show what sells, so you stock smarter.", clips: ["chart", "target"] },
    { shape: "hero", eyebrow: "Duka Pro", headline: "Your brand on *your own .com*", body: "Connect your own domain with Duka Pro.", clips: ["globe", "star"] },
    { shape: "list", eyebrow: "Duka Pay", headline: "Why vendors love *Duka Pay*", points: ["Payments confirmed automatically", "Secured by Paystack", "Payouts the next working day", "No more proof-of-payment chats"], clips: ["card", "wallet"] },
    { shape: "hero", eyebrow: "Product links", headline: "Every product has its *own link*", body: "Share one item on WhatsApp and it shows a picture card with the price.", clips: ["phone", "tag"] },
  ]),
  ...P("seasonal", [
    { shape: "hero", eyebrow: "Detty December", headline: "Is your store *ready* for December?", body: "Shoppers are spending. Make it easy for them to buy from you.", clips: ["gift", "bag"] },
    { shape: "list", eyebrow: "Festive season", headline: "Get ready for the *festive rush*", points: ["Restock your best sellers", "Set clear delivery cut-off dates", "Share your link every day", "Turn on low-stock alerts"], clips: ["gift", "box"] },
    { shape: "hero", eyebrow: "New year", headline: "New year, *new store*", body: "Start the year selling online. Open your free Duka store.", clips: ["rocket", "sparkles"] },
    { shape: "hero", eyebrow: "Valentine's season", headline: "Make it easy to *buy love*", body: "Gift sets, perfumes, flowers, treats: sell them from your Duka store.", clips: ["heart", "gift"] },
    { shape: "hero", eyebrow: "Sallah", headline: "*Barka da Sallah* to every vendor", body: "Wishing you joy, peace and full order books.", cta: "Share your store", clips: ["gift", "sparkles"] },
    { shape: "hero", eyebrow: "Black Friday", headline: "Running a *Black Friday* sale?", body: "Share your store link early, and use Pro discount codes for your deals.", clips: ["tag", "coupon"] },
    { shape: "hero", eyebrow: "October 1st", headline: "Proudly *Naija*. Proudly online.", body: "Happy Independence Day to every Nigerian business building something great.", clips: ["naija", "pin"] },
    { shape: "hero", eyebrow: "Easter", headline: "*Happy Easter* from Duka", body: "Rest well. Your store keeps taking orders.", clips: ["gift", "moon"] },
    { shape: "hero", eyebrow: "Back to school", headline: "*Back to school* season is here", body: "Uniforms, bags, books, snacks: put them in front of parents with one link.", clips: ["bag", "calendar"] },
    { shape: "hero", eyebrow: "Mother's Day", headline: "Celebrating the *mums* who sell", body: "To every mum running a business: we see you.", cta: "Share your store", clips: ["heart", "people"] },
    { shape: "hero", eyebrow: "Christmas", headline: "*Merry Christmas* from Duka", body: "Thank you for building your business with us.", clips: ["gift", "star"] },
    { shape: "hero", eyebrow: "Salary week", headline: "Salary has *landed*", body: "Remind customers your store is open. Share your link today.", clips: ["money", "megaphone"] },
  ]),
  ...P("engagement", [
    { shape: "question", headline: "What do you *sell*?", body: "Drop it in the comments.", clips: ["stall", "bag"] },
    { shape: "question", headline: "Which one *are you*?", titleA: "DM for price", titleB: "Price on every product", body: "Be honest in the comments.", clips: ["chat", "tag"] },
    { shape: "question", headline: "How many times did someone ask *“how much?”* today?", body: "Drop the number in the comments.", clips: ["chat", "phone"] },
    { shape: "question", headline: "Tag a vendor who needs a *store link*", body: "Send this to them. Duka is free to start.", clips: ["people", "phone"] },
    { shape: "question", headline: "Pay on delivery or *transfer*?", titleA: "Pay on delivery", titleB: "Transfer", body: "Which do your customers prefer?", clips: ["money", "card"] },
    { shape: "question", headline: "Finish the sentence: *my best seller is…*", body: "Tell us in the comments.", clips: ["star", "bag"] },
    { shape: "question", headline: "What's the *hardest part* of selling online?", body: "Tell us. We're building Duka for you.", clips: ["bulb", "people"] },
    { shape: "question", headline: "When do your customers *order most*?", titleA: "Morning", titleB: "Late night", body: "Comment your answer.", clips: ["clock", "moon"] },
    { shape: "question", headline: "What would your *store link* be?", body: "yourname.dukanigeria.com: comment yours.", clips: ["store", "globe"] },
    { shape: "question", headline: "Which city are you *selling from*?", body: "Lagos? Abuja? Kano? PH? Tell us below.", clips: ["pin", "naija"] },
    { shape: "question", headline: "Where do you get *more orders*?", titleA: "Instagram", titleB: "WhatsApp", body: "Comment your answer.", clips: ["phone", "chat"] },
    { shape: "question", headline: "Share your store link *below*", body: "Let's support each other. Shop small, shop Naija.", clips: ["megaphone", "heart"] },
  ]),
  ...P("awareness", [
    { shape: "hero", eyebrow: "Meet Duka", headline: "Duka is how Nigeria *sells online*", body: "A free online store for small businesses: products, checkout, orders and payouts in one place.", clips: ["store", "naija"] },
    { shape: "hero", eyebrow: "What is Duka?", headline: "Your shop, *online*, in minutes", body: "Duka gives any small business its own store link, with card, transfer, USSD and pay on delivery.", clips: ["store", "phone"] },
    { shape: "list", eyebrow: "Duka in one minute", headline: "What *Duka* does", points: ["Gives you a free online store", "Takes payments for you", "Keeps every order in one dashboard", "Sends receipts and updates for you"], clips: ["store", "laptop"] },
    { shape: "hero", eyebrow: "For shoppers", headline: "Shop from *Duka stores* with confidence", body: "Clear prices, a proper checkout and a receipt for every order.", clips: ["cart", "shield"] },
    { shape: "hero", eyebrow: "For shoppers", headline: "Pay safely. *No screenshots.*", body: "Duka Pay confirms your payment automatically, secured by Paystack.", clips: ["card", "shield"] },
    { shape: "hero", eyebrow: "For shoppers", headline: "Look for the *verified* badge", body: "Verified sellers on Duka Discover have earned it. Shop with peace of mind.", clips: ["seal", "star"] },
    { shape: "list", eyebrow: "For shoppers", headline: "Why buy from a *Duka store*", points: ["See prices before you ask", "Pay by card, transfer, USSD or on delivery", "Get a receipt for every order", "Get updates when it ships"], clips: ["cart", "receipt"] },
    { shape: "hero", eyebrow: "For shoppers", headline: "Know where your *order* is", body: "Duka stores send updates when your order is confirmed, shipped and delivered.", clips: ["okada", "bell"] },
    { shape: "stat", eyebrow: "Duka", stat: "₦0", statLabel: "to open a store", body: "Free to start. No card. No developer.", clips: ["piggy", "store"] },
    { shape: "stat", eyebrow: "Duka", stat: "1 link", statLabel: "for everything you sell", body: "yourbrand.dukanigeria.com: browse, order and pay in one place.", clips: ["globe", "phone"] },
    { shape: "hero", eyebrow: "Made in Nigeria", headline: "Built for *Nigerian* businesses", body: "Naira prices, local payment options and WhatsApp built in.", clips: ["naija", "store"] },
    { shape: "hero", eyebrow: "Discover", headline: "Find new stores on *Duka Discover*", body: "Duka stores are listed on Duka Discover, so shoppers can find them.", clips: ["search", "store"] },
    { shape: "hero", headline: "Small business. *Big store energy.*", body: "Duka gives you the checkout, receipts and dashboard the big brands have.", clips: ["store", "sparkles"] },
    { shape: "hero", headline: "Every business deserves a *storefront*", body: "Not just a page. A real store with checkout. Free on Duka.", clips: ["store", "stall"] },
    { shape: "stat", eyebrow: "Always open", stat: "24/7", statLabel: "shopping, even while you sleep", body: "Customers can order and pay at any hour.", clips: ["moon", "clock"] },
    { shape: "hero", eyebrow: "Duka", headline: "Selling online, *made simple*", body: "Add products, share your link, get paid. That's it.", clips: ["phone", "rocket"] },
  ]),
  ...P("learn", [
    { shape: "tip", eyebrow: "Stay safe", headline: "Beware of *fake alerts*", body: "Don't release goods on a screenshot. Duka Pay confirms payments automatically.", clips: ["shield", "bank"] },
    { shape: "tip", eyebrow: "Stay safe", headline: "Confirm before you *dispatch*", body: "Check the payment shows in your dashboard before goods leave your hands.", clips: ["shield", "box"] },
    { shape: "list", eyebrow: "Stay safe", headline: "Signs a payment *isn't real*", points: ["Only a screenshot as proof", "Pressure to ship right now", "“Bank network” excuses", "Asking you to refund extra"], clips: ["shield", "bulb"] },
    { shape: "versus", headline: "Screenshots vs *Duka Pay*", titleA: "Screenshot proof", titleB: "Duka Pay", cons: ["Easy to fake", "You check your bank each time", "Disputes later"], points: ["Confirmed automatically", "Secured by Paystack", "Payout the next working day"], clips: ["card", "shield"] },
    { shape: "tip", eyebrow: "Online business 101", headline: "Your *brand* is a promise", body: "Same name, logo and colours everywhere: your store, your bio, your packaging.", clips: ["star", "sparkles"] },
    { shape: "tip", eyebrow: "Online business 101", headline: "Write down *every sale*", body: "Your Duka dashboard keeps a record of orders and revenue for you.", clips: ["chart", "clipboard"] },
    { shape: "tip", eyebrow: "Online business 101", headline: "Know your *best customers*", body: "Look at who orders again, then thank them and tell them about new stock.", clips: ["heart", "people"] },
    { shape: "tip", eyebrow: "Online business 101", headline: "Packaging is *marketing*", body: "Neat packaging and a thank-you note make customers share and come back.", clips: ["box", "gift"] },
    { shape: "tip", eyebrow: "Online business 101", headline: "Answer the question *before it's asked*", body: "Put sizes, colours, delivery areas and fees in every product description.", clips: ["chat", "clipboard"] },
    { shape: "list", eyebrow: "Customer care", headline: "How to handle a *complaint*", points: ["Reply quickly and calmly", "Say sorry and listen", "Offer a fair fix", "Follow up after"], clips: ["chat", "heart"] },
    { shape: "steps", eyebrow: "Pricing 101", headline: "How to set your *price*", steps: [{ title: "Add your costs", text: "Product, packaging, delivery", icon: "receipt" }, { title: "Add your time", text: "Your work is worth paying for", icon: "users" }, { title: "Add your profit", text: "Then check the market", icon: "tag" }], clips: ["money", "chart"] },
    { shape: "tip", eyebrow: "Pricing 101", headline: "Don't race to the *bottom*", body: "Compete on trust and service, not just price. A proper store builds that trust.", clips: ["tag", "shield"] },
    { shape: "steps", eyebrow: "Social media 101", headline: "Turn followers into *buyers*", steps: [{ title: "Post the product", text: "Clear photo, clear price", icon: "phone" }, { title: "Add your link", text: "In the caption and your bio", icon: "link" }, { title: "Let them check out", text: "No DMs needed", icon: "cart" }], clips: ["phone", "people"] },
    { shape: "tip", eyebrow: "Social media 101", headline: "Show it *in use*", body: "A short video of your product in action beats ten flat photos.", clips: ["phone", "sparkles"] },
    { shape: "tip", eyebrow: "Social media 101", headline: "Consistency beats *going viral*", body: "Post a little every day. Your store link should always be one tap away.", clips: ["calendar", "megaphone"] },
    { shape: "list", eyebrow: "Online business 101", headline: "What customers *trust*", points: ["Clear prices", "Real photos", "A proper checkout", "Fast replies and receipts"], clips: ["shield", "star"] },
    { shape: "versus", headline: "Instagram page vs *online store*", titleA: "Only an Instagram page", titleB: "A Duka store", cons: ["“DM for price”", "Orders lost in chats", "Payment by screenshot"], points: ["Prices on every product", "Every order in a dashboard", "Payments confirmed for you"], clips: ["phone", "store"] },
    { shape: "tip", eyebrow: "Delivery 101", headline: "Set *delivery* expectations", body: "Tell customers when orders leave and roughly when they'll arrive. Then keep it.", clips: ["okada", "clock"] },
    { shape: "tip", eyebrow: "Stock 101", headline: "Never sell what you *don't have*", body: "Duka updates stock as orders come in and alerts you when it's low.", clips: ["box", "bell"] },
    { shape: "steps", eyebrow: "Online business 101", headline: "Go from *idea* to first sale", steps: [{ title: "Pick what to sell", text: "Start with what you know", icon: "bag" }, { title: "Open a free store", text: "Get your link on Duka", icon: "store" }, { title: "Tell everyone", text: "Status, bio, group chats", icon: "send" }, { title: "Deliver well", text: "Then ask for a review", icon: "truck" }], clips: ["rocket", "bulb"] },
    { shape: "tip", eyebrow: "Did you know?", headline: "Your products can show on *Google*", body: "Name them the way people search, and describe them well.", clips: ["search", "globe"] },
    { shape: "tip", eyebrow: "Did you know?", headline: "Abandoned carts are *lost sales*", body: "Duka Pro sends cart reminders to bring those customers back.", clips: ["cart", "bell"] },
  ]),
  ...P("powered", [
    { shape: "hero", eyebrow: "Powered by Duka", headline: "This store is *powered by Duka*", body: "Products, checkout, payments and receipts, all in one place.", clips: ["store", "seal"] },
    { shape: "list", eyebrow: "Powered by Duka", headline: "Every Duka store *comes with*", points: ["Its own store link", "Checkout with 4 ways to pay", "Automatic receipts", "A live order dashboard"], clips: ["store", "receipt"] },
    { shape: "hero", eyebrow: "Powered by Duka", headline: "Your store *could look like this*", body: "Pick a ready-made theme, add your products and share your link.", clips: ["phone", "sparkles"] },
    { shape: "question", headline: "Is your store *powered by Duka*?", body: "Drop your store link in the comments. Let's shop small.", clips: ["store", "megaphone"] },
    { shape: "question", headline: "Show us your *Duka store*", body: "Comment your link. We love seeing what you're building.", clips: ["store", "heart"] },
    { shape: "hero", eyebrow: "Powered by Duka", headline: "Boutiques *powered by Duka*", body: "Sizes, colours and stock in one store. Checkout in a tap.", clips: ["dress", "store"] },
    { shape: "hero", eyebrow: "Powered by Duka", headline: "Kitchens *powered by Duka*", body: "Menus, orders and payments sorted, so you can focus on the food.", clips: ["jollof", "store"] },
    { shape: "hero", eyebrow: "Powered by Duka", headline: "Gadget shops *powered by Duka*", body: "Secure checkout with Duka Pay and stock that updates itself.", clips: ["headphones", "shield"] },
    { shape: "hero", eyebrow: "Powered by Duka", headline: "Salons *powered by Duka*", body: "Sell products and take bookings from the same store.", clips: ["service", "beauty"] },
    { shape: "hero", eyebrow: "Powered by Duka", headline: "Beauty brands *powered by Duka*", body: "A store that looks as good as your products.", clips: ["beauty", "sparkles"] },
    { shape: "hero", eyebrow: "Powered by Duka", headline: "Bakers *powered by Duka*", body: "Show your best bakes and take orders and payments online.", clips: ["cake", "store"] },
    { shape: "list", eyebrow: "Behind every Duka store", headline: "What happens *after you click pay*", points: ["Payment is confirmed", "The seller gets an alert", "You get a receipt", "You get delivery updates"], clips: ["card", "bell"] },
    { shape: "hero", eyebrow: "Powered by Duka", headline: "Add *“Shop on Duka”* to your bio", body: "Put your store link where customers already look.", clips: ["phone", "globe"] },
    { shape: "hero", eyebrow: "Powered by Duka", headline: "*Verified* stores stand out", body: "Earn the verified-seller badge and get noticed on Duka Discover.", clips: ["seal", "trophy"] },
  ]),
  ...P("ads", [
    { shape: "hero", headline: "Stop saying *“DM for price”*", body: "Open a free Duka store. Prices, checkout and receipts built in.", cta: "Start free", clips: ["chat", "store"] },
    { shape: "hero", headline: "Your online store. *Free.* Today.", body: "Sign up, add products, share your link.", clips: ["store", "rocket"] },
    { shape: "promo", badge: "FREE", statLabel: "store", headline: "Get your *free* online store", body: "No card. No developer. Just your products and your link.", clips: ["store", "piggy"] },
    { shape: "hero", headline: "Get paid *while you sleep*", body: "Customers order and pay 24/7. Payouts land the next working day.", clips: ["moon", "wallet"] },
    { shape: "hero", headline: "One link. *Every order.*", body: "Instagram, WhatsApp, TikTok: send them all to your Duka store.", clips: ["globe", "phone"] },
    { shape: "stat", stat: "₦0", statLabel: "to start selling online", body: "Open your Duka store free. Upgrade only when you're ready.", clips: ["piggy", "rocket"] },
    { shape: "hero", headline: "Sell like a *big brand*", body: "Checkout, receipts and order updates for your small business. Free to start.", clips: ["store", "star"] },
    { shape: "hero", headline: "No more *“send proof”*", body: "Duka Pay confirms payments for you. Secured by Paystack.", clips: ["card", "shield"] },
    { shape: "promo", badge: "NEW", statLabel: "store", headline: "Your business is *ready* for online", body: "Open your Duka store in minutes.", clips: ["rocket", "store"] },
    { shape: "hero", headline: "Customers are *online*. Are you?", body: "Put your products where they shop. Free on Duka.", clips: ["phone", "people"] },
    { shape: "hero", headline: "Turn your *followers* into buyers", body: "Add your Duka store link to your bio today.", clips: ["people", "cart"] },
    { shape: "promo", badge: "₦0", statLabel: "to start", headline: "Start selling online *today*", body: "Your free store link is one sign-up away.", clips: ["store", "rocket"] },
    { shape: "hero", headline: "Your hustle deserves a *website*", body: "Get one free with Duka. No coding.", clips: ["laptop", "sparkles"] },
    { shape: "hero", headline: "Sell on *WhatsApp* without the stress", body: "The Duka shop bot lets customers browse and pay in the chat.", clips: ["chat", "bot"] },
    { shape: "stat", stat: "4 ways", statLabel: "to get paid", body: "Card, transfer, USSD and pay on delivery.", clips: ["card", "money"] },
    { shape: "promo", badge: "PRO", statLabel: "plan", headline: "Your own *.com*, on Duka Pro", body: "Plus discount codes, cart reminders and analytics.", clips: ["globe", "chart"] },
    { shape: "hero", headline: "Open shop. *Anywhere.*", body: "Lagos, Kano, Enugu, PH: sell to customers across Nigeria with one link.", clips: ["pin", "naija"] },
    { shape: "hero", headline: "*Less chatting.* More selling.", body: "Prices, checkout and receipts do the talking.", clips: ["chat", "chart"] },
  ]),
  ...P("sales", [
    { shape: "promo", badge: "SALE", statLabel: "your way", headline: "Run your own *sale* on Duka", body: "Create discount codes on Duka Pro and share them with customers.", clips: ["tag", "coupon"] },
    { shape: "promo", badge: "CODES", statLabel: "on Pro", headline: "Discount codes in a *few taps*", body: "Set the amount, share the code, watch the orders.", clips: ["coupon", "phone"] },
    { shape: "steps", eyebrow: "Sales", headline: "Run a *weekend sale*", steps: [{ title: "Pick your products", text: "Slow sellers or new stock", icon: "bag" }, { title: "Create a code", text: "On Duka Pro", icon: "tag" }, { title: "Announce it", text: "Status, bio, group chats", icon: "send" }, { title: "End on time", text: "Urgency sells", icon: "bell" }], clips: ["tag", "calendar"] },
    { shape: "tip", eyebrow: "Sales tip", headline: "A sale needs an *end date*", body: "“This weekend only” gets more orders than “sale on”.", clips: ["clock", "tag"] },
    { shape: "tip", eyebrow: "Sales tip", headline: "Bundle to *sell more*", body: "Pair items that go together and price the set well.", clips: ["gift", "bag"] },
    { shape: "promo", badge: "DEAL", statLabel: "bundles", headline: "Make *combo deals* your customers love", body: "Bundle products in your Duka store and share one link.", clips: ["gift", "box"] },
    { shape: "hero", eyebrow: "Flash sale", headline: "Planning a *flash sale*?", body: "Restock first, turn on low-stock alerts, then share your link.", clips: ["tag", "bell"] },
    { shape: "list", eyebrow: "Sales", headline: "Before you run a *promo*", points: ["Check your stock", "Set a clear end date", "Create your discount code", "Tell past customers first"], clips: ["clipboard", "coupon"] },
    { shape: "promo", badge: "SALE", statLabel: "season", headline: "Get your store *sale-ready*", body: "Ember months are coming. Restock and plan your deals now.", clips: ["calendar", "gift"] },
    { shape: "tip", eyebrow: "Sales tip", headline: "Reward your *loyal* customers", body: "Send past buyers a code before everyone else.", clips: ["heart", "coupon"] },
    { shape: "hero", eyebrow: "Black Friday", headline: "Your *Black Friday* checklist", body: "Stock up, set your codes, and share your link early.", clips: ["tag", "clipboard"] },
    { shape: "tip", eyebrow: "Sales tip", headline: "Win back *abandoned carts*", body: "Cart reminders on Duka Pro nudge shoppers to finish checking out.", clips: ["cart", "bell"] },
    { shape: "promo", badge: "PROMO", statLabel: "codes", headline: "Launch with a *promo code*", body: "New store? Give your first customers a reason to order.", clips: ["rocket", "coupon"] },
    { shape: "hero", eyebrow: "Sales", headline: "*Clearance* time? Make it easy", body: "List the items, set a code, share one link. Stock updates itself.", clips: ["box", "tag"] },
  ]),
  ...P("niches", [
    { shape: "hero", eyebrow: "Fashion", headline: "Sell your *fashion* online", body: "Ankara, aso ebi, ready-to-wear: sizes, colours and stock in one store.", clips: ["dress", "bag"] },
    { shape: "hero", eyebrow: "Food", headline: "Take *food orders* without the wahala", body: "Jollof, small chops, cakes: let customers order and pay online.", clips: ["jollof", "cake"] },
    { shape: "hero", eyebrow: "Beauty", headline: "Your *beauty brand*, online", body: "Skincare, hair, makeup: a store that looks as good as your products.", clips: ["beauty", "sparkles"] },
    { shape: "hero", eyebrow: "Gadgets", headline: "Sell *gadgets* with confidence", body: "Phones, accessories, electronics: secure checkout with Duka Pay.", clips: ["headphones", "shield"] },
    { shape: "hero", eyebrow: "Home & living", headline: "*Home & living*, sold online", body: "Decor, plants, kitchen items: show them off in a clean store.", clips: ["plant", "okada"] },
    { shape: "hero", eyebrow: "Services", headline: "Take *bookings* for your services", body: "Barbers, stylists, tailors, makeup artists: let clients book from your store.", clips: ["service", "calendar"] },
    { shape: "hero", eyebrow: "Shoes", headline: "Step into *online sales*", body: "Sneakers, slides, heels: list every size and let stock update itself.", clips: ["sneaker", "box"] },
    { shape: "hero", eyebrow: "Bakers", headline: "Let your *cakes* sell themselves", body: "Show your best bakes and take orders and payments online.", clips: ["cake", "heart"] },
    { shape: "list", headline: "Duka works for *every kind* of seller", points: ["Fashion and shoes", "Food and bakes", "Beauty and skincare", "Gadgets, home and services"], clips: ["stall", "store"] },
    { shape: "hero", eyebrow: "Side hustle", headline: "Got a *side hustle*?", body: "Open a free store and sell in your spare time. Your link works while you work.", clips: ["moon", "phone"] },
    { shape: "hero", eyebrow: "Students", headline: "Selling on *campus*?", body: "One link for your whole stock. Share it in every class group.", clips: ["phone", "people"] },
    { shape: "hero", eyebrow: "Market traders", headline: "From the *market* to the internet", body: "Keep your stall. Add an online store that reaches more customers.", clips: ["stall", "okada"] },
  ]),
];

export const postById = (id: string) => POSTS.find((p) => p.id === id);
export const postsIn = (cat: CategoryId) => POSTS.filter((p) => p.cat === cat);
