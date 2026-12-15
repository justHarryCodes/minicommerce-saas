// Nigeria's 36 states and the FCT, as stores and shoppers pick them.
// Shared by the website and (copied) the Duka mobile app.

export const NG_STATES = [
  "Abia", "Adamawa", "Akwa Ibom", "Anambra", "Bauchi", "Bayelsa", "Benue", "Borno", "Cross River", "Delta",
  "Ebonyi", "Edo", "Ekiti", "Enugu", "FCT", "Gombe", "Imo", "Jigawa", "Kaduna", "Kano", "Katsina", "Kebbi",
  "Kogi", "Kwara", "Lagos", "Nasarawa", "Niger", "Ogun", "Ondo", "Osun", "Oyo", "Plateau", "Rivers", "Sokoto",
  "Taraba", "Yobe", "Zamfara",
] as const;

export type NgState = (typeof NG_STATES)[number];

/** Shown for the FCT, which people call Abuja */
export const stateLabel = (s: string) => (s === "FCT" ? "Abuja (FCT)" : s);

const ALIASES: Record<string, NgState> = {
  abuja: "FCT",
  "federal capital territory": "FCT",
  "f.c.t": "FCT",
  fct: "FCT",
  "akwa-ibom": "Akwa Ibom",
  akwaibom: "Akwa Ibom",
  "cross-river": "Cross River",
  crossriver: "Cross River",
  nassarawa: "Nasarawa",
  "port harcourt": "Rivers",
  ibadan: "Oyo",
  ikeja: "Lagos",
  lekki: "Lagos",
  benin: "Edo",
  "benin city": "Edo",
  calabar: "Cross River",
  uyo: "Akwa Ibom",
  owerri: "Imo",
  abeokuta: "Ogun",
  ilorin: "Kwara",
  jos: "Plateau",
  warri: "Delta",
  asaba: "Delta",
  onitsha: "Anambra",
  awka: "Anambra",
  aba: "Abia",
  umuahia: "Abia",
  yola: "Adamawa",
  maiduguri: "Borno",
  makurdi: "Benue",
  abakaliki: "Ebonyi",
  "ado ekiti": "Ekiti",
  "ado-ekiti": "Ekiti",
  lokoja: "Kogi",
  minna: "Niger",
  akure: "Ondo",
  osogbo: "Osun",
  oshogbo: "Osun",
  yenagoa: "Bayelsa",
  lafia: "Nasarawa",
  dutse: "Jigawa",
  "birnin kebbi": "Kebbi",
  gusau: "Zamfara",
  damaturu: "Yobe",
  jalingo: "Taraba",
};

const BY_LOWER = new Map(NG_STATES.map((s) => [s.toLowerCase(), s]));

/** "Lagos State", "lagos", "Abuja" … → the canonical state, or null. */
export function normalizeState(input: string | null | undefined): NgState | null {
  if (!input) return null;
  const t = input.toLowerCase().replace(/,/g, "").trim().replace(/\s+state$/, "").trim();
  return BY_LOWER.get(t) ?? ALIASES[t] ?? null;
}

/** The first state (or well-known city) named anywhere in a free-text address. */
export function findStateIn(text: string | null | undefined): NgState | null {
  if (!text) return null;
  const t = ` ${text.toLowerCase().replace(/[^a-z\s-]/g, " ").replace(/\s+/g, " ")} `;
  for (const s of NG_STATES) if (s !== "Niger" && t.includes(` ${s.toLowerCase()} `)) return s;
  for (const [alias, s] of Object.entries(ALIASES)) if (alias.length > 3 && t.includes(` ${alias} `)) return s;
  return null;
}
