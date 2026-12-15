// Line icons for Studio designs, drawn on a 24×24 grid with round caps.
// They're plain SVG path data so the canvas can stroke them at any size and
// colour. "M9 13h.01" style segments draw dots.

export const ICONS = {
  cart: "M3 4h2.5l2.2 10.3a1.6 1.6 0 0 0 1.6 1.3h8.4a1.6 1.6 0 0 0 1.6-1.2L21 8H6.3 M11 20a1.5 1.5 0 1 1-3 0a1.5 1.5 0 1 1 3 0 M19 20a1.5 1.5 0 1 1-3 0a1.5 1.5 0 1 1 3 0",
  bag: "M5 8h14l-1 13H6z M9 8V6.5a3 3 0 0 1 6 0V8",
  store: "M3 9l2-5h14l2 5 M3 9h18 M3 9a3 3 0 0 0 6 0a3 3 0 0 0 6 0a3 3 0 0 0 6 0 M5 12v8h14v-8 M10 20v-5h4v5",
  phone: "M8 2h8a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z M11 18.5h2",
  truck: "M2 6h11v10H2z M13 9h4.5l3.5 4v3h-8 M8 18a2 2 0 1 1-4 0a2 2 0 1 1 4 0 M19 18a2 2 0 1 1-4 0a2 2 0 1 1 4 0",
  wallet: "M20 9V6a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15v11H5a2 2 0 0 1-2-2V7 M17 14.5h.01",
  card: "M2 6.5A2.5 2.5 0 0 1 4.5 4h15A2.5 2.5 0 0 1 22 6.5v11a2.5 2.5 0 0 1-2.5 2.5h-15A2.5 2.5 0 0 1 2 17.5z M2 10h20 M6 15h4",
  naira: "M7 20V4l10 16V4 M4 10h16 M4 14h16",
  chat: "M21 11.5a8.5 8.5 0 0 1-12.3 7.6L4 20.5l1.4-4.4A8.5 8.5 0 1 1 21 11.5z",
  whatsapp: "M21 11.5a8.5 8.5 0 0 1-12.3 7.6L4 20.5l1.4-4.4A8.5 8.5 0 1 1 21 11.5z M9.2 8.6c-.4 2.9 2.4 6 5.4 6.2l1-1.3-1.8-1-1 .7a5 5 0 0 1-2-2l.7-1-1-1.8z",
  chart: "M4 20h16 M7 16v-4 M12 16V7 M17 16v-7",
  trend: "M3 17l6-6 4 4 8-8 M15 7h6v6",
  bell: "M6 16v-5a6 6 0 0 1 12 0v5l2 2H4z M10 21h4",
  box: "M3 7.5L12 3l9 4.5v9L12 21l-9-4.5z M3 7.5l9 4.5 9-4.5 M12 12v9",
  tag: "M3 12V4h8l10 10-8 8z M8.5 8a1 1 0 1 1-2 0a1 1 0 1 1 2 0",
  link: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1 M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1",
  globe: "M21 12a9 9 0 1 1-18 0a9 9 0 1 1 18 0 M3 12h18 M12 3c2.4 2.5 3.5 5.5 3.5 9s-1.1 6.5-3.5 9c-2.4-2.5-3.5-5.5-3.5-9s1.1-6.5 3.5-9z",
  search: "M18 11a7 7 0 1 1-14 0a7 7 0 1 1 14 0 M16 16l5 5",
  star: "M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3l-5.5 2.9 1-6.2L3 9.6l6.2-.9z",
  shield: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z M8.5 12l2.5 2.5 4.5-5",
  clock: "M21 12a9 9 0 1 1-18 0a9 9 0 1 1 18 0 M12 7v5l3 2",
  users: "M16 20v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1 M13.5 8a4 4 0 1 1-8 0a4 4 0 1 1 8 0 M17 4.5a3.5 3.5 0 0 1 0 7 M21 20v-1a4 4 0 0 0-3-3.9",
  sparkles: "M11 3l1.8 5.2L18 10l-5.2 1.8L11 17l-1.8-5.2L4 10l5.2-1.8z M19 15l.8 2.2 2.2.8-2.2.8L19 21l-.8-2.2-2.2-.8 2.2-.8z",
  check: "M5 12.5l4.5 4.5L19 7",
  x: "M6 6l12 12 M18 6L6 18",
  send: "M22 2L11 13 M22 2l-7 20-4-9-9-4z",
  receipt: "M5 3h14v18l-2.5-1.5L14 21l-2-1.5-2 1.5-2.5-1.5L5 21z M9 8h6 M9 12h6 M9 16h3",
  percent: "M19 5L5 19 M9 6.5a2.5 2.5 0 1 1-5 0a2.5 2.5 0 1 1 5 0 M20 17.5a2.5 2.5 0 1 1-5 0a2.5 2.5 0 1 1 5 0",
  zap: "M13 2L4 14h7l-1 8 9-12h-7z",
  heart: "M12 20s-7.5-4.5-9-9.5C2 7 4.5 4 7.5 4c2 0 3.5 1 4.5 2.5C13 5 14.5 4 16.5 4c3 0 5.5 3 4.5 6.5-1.5 5-9 9.5-9 9.5z",
  lock: "M5 11h14v10H5z M8 11V7a4 4 0 0 1 8 0v4 M12 15v2",
  bank: "M3 10l9-6 9 6 M5 10v8 M9.7 10v8 M14.3 10v8 M19 10v8 M3 20.5h18",
  pin: "M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z M14.5 9a2.5 2.5 0 1 1-5 0a2.5 2.5 0 1 1 5 0",
  calendar: "M3 6.5A2.5 2.5 0 0 1 5.5 4h13A2.5 2.5 0 0 1 21 6.5v12a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 18.5z M3 10h18 M8 2v4 M16 2v4",
  bot: "M5 9.5A2.5 2.5 0 0 1 7.5 7h9A2.5 2.5 0 0 1 19 9.5v7a2.5 2.5 0 0 1-2.5 2.5h-9A2.5 2.5 0 0 1 5 16.5z M12 7V4 M9.5 13h.01 M14.5 13h.01 M2 12v2 M22 12v2",
  palette: "M12 3a9 9 0 0 0 0 18c1.1 0 1.8-.8 1.8-1.7 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-.9.8-1.7 1.7-1.7H17a4 4 0 0 0 4-4c0-4.4-4-8.2-9-8.2z M7.5 11h.01 M10 7h.01 M15 7.5h.01",
  qr: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h3v3h-3z M20 14v.01 M14 20.5h.01 M17.5 20.5H21v-3",
  gift: "M3 8h18v4H3z M5 12v9h14v-9 M12 8v13 M12 8C10 4 7 4 7 6s3 2 5 2c2 0 5 0 5-2s-3-2-5 2",
  rocket: "M12 15l-3-3c1-4 4-8 10-9-1 6-5 9-9 10z M9 12l-4 1 2-4 4-1 M12 15l-1 4 4-2 1-4 M5.5 17.5L3 21",
  smile: "M21 12a9 9 0 1 1-18 0a9 9 0 1 1 18 0 M8 14s1.5 2 4 2 4-2 4-2 M9 9.5h.01 M15 9.5h.01",
  shirt: "M8 3l4 2 4-2 5 4-3 3-2-1v12H8V9l-2 1-3-3z",
  home: "M3 11l9-8 9 8 M5 9.5V21h14V9.5 M10 21v-6h4v6",
} as const;

export type IconName = keyof typeof ICONS;
export const ICON_NAMES = Object.keys(ICONS) as IconName[];

export const iconPath = (name: string): string => ICONS[name as IconName] ?? ICONS.sparkles;

const cache = new Map<string, Path2D>();
/** A cached Path2D (browser only) */
export function iconPath2D(name: string): Path2D {
  let p = cache.get(name);
  if (!p) {
    p = new Path2D(iconPath(name));
    cache.set(name, p);
  }
  return p;
}
