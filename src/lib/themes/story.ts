// The landing page's theme story: our most premium themes, one per kind of
// seller, each with a line about what it does for them. Only themes with a real
// screenshot (public/theme-previews) are used.
import { THEMES, getTheme } from "./catalog";
import { themePreviewSrc } from "./previews";
import type { ThemeStoryItem } from "@/app/landing/ThemeStory";

// Our most premium designs (signature and premium tiers), one per kind of seller.
const STORY: { id: string; kind: string; title: string; caption: string }[] = [
  {
    id: "nexus",
    kind: "Phones & gadgets",
    title: "Make every phone look like a flagship launch.",
    caption: "Products glow on a lit podium, with showcase tiles and live flash deals that make buyers stop scrolling.",
  },
  {
    id: "stride",
    kind: "Sneakers & fashion",
    title: "Drop day, every day.",
    caption: "A bold dark hero, condensed type and a big sale banner, built for sneakers and streetwear that sell out.",
  },
  {
    id: "ember",
    kind: "Food & kitchens",
    title: "Your best dish, in the spotlight.",
    caption: "A tabbed menu, a hero plate and a live deal countdown, so hungry customers order before they think twice.",
  },
  {
    id: "dew",
    kind: "Beauty & skincare",
    title: "A skincare brand, not a price list.",
    caption: "Calm botanical colours, a floating benefits card and a routine-builder that shows shoppers what to buy next.",
  },
  {
    id: "oud-house",
    kind: "Perfume & scents",
    title: "Make every bottle feel like a luxury.",
    caption: "Warm amber and burgundy pages that let your oud, attars and oils do the talking.",
  },
  {
    id: "wig-vault",
    kind: "Hair & wigs",
    title: "Statement units deserve a statement store.",
    caption: "Bold, dark and confident, with rose accents that show lengths, textures and laces at their best.",
  },
  {
    id: "luxe-living",
    kind: "Home & interior",
    title: "A showroom, open around the clock.",
    caption: "Deep green and brass for statement furniture and décor, so buyers feel the quality before they see it.",
  },
  {
    id: "blitz",
    kind: "Deals & everyday shopping",
    title: "Turn every visit into a deal hunt.",
    caption: "Daily-deal countdowns, discount badges and limited drops in loud, cheerful colours that move stock fast.",
  },
  {
    id: "salon",
    kind: "Services & bookings",
    title: "Let clients book, not just ask.",
    caption: "Show your services, prices and open slots, and let people book a time straight from your link.",
  },
];

export function themeStoryItems(): ThemeStoryItem[] {
  return STORY.flatMap((s) => {
    const t = getTheme(s.id);
    if (!t || !themePreviewSrc(s.id)) return [];
    return [{ id: s.id, name: t.name, accent: t.tokens.accent, kind: s.kind, title: s.title, caption: s.caption }];
  });
}

export const THEME_COUNT = THEMES.length;
