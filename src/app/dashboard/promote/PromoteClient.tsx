"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import {
  BadgeCheck, CalendarDays, Check, CircleAlert, Eye, ImageIcon, Loader2, Lock, MapPin, Megaphone, MousePointerClick, Package, Sparkles, Store,
} from "lucide-react";
import { cn, formatPrice } from "@/lib/utils";
import { ImageUpload } from "@/components/ui/ImageUpload";
import { NG_STATES, stateLabel } from "@/lib/nigeria";
import {
  MAX_PROMO_PRODUCTS, PHASE_LABEL, PLAN_PROMO_DISCOUNT, PROMO_DAYS, PROMO_KINDS, PROMOS, promoPhase, promoPrice,
  type PromoKind, type PromoPhase, type Promotion,
} from "@/lib/promotions-shared";

type Row = Promotion & { views: number; clicks: number };
type Product = { id: string; name: string; price: number; image: string | null; inStock: boolean };
type Quote = { list: number; discount: number; total: number; planDiscount: boolean; spotsLeft: number; starts: string; ends: string };

const KIND_ICON: Record<PromoKind, typeof Store> = { featured_store: Store, promoted_products: Package, home_banner: ImageIcon };

const PHASE_STYLE: Record<PromoPhase, string> = {
  live: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  upcoming: "bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300",
  in_review: "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
  awaiting_payment: "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300",
  ended: "bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400",
  rejected: "bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300",
  cancelled: "bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400",
};

const INPUT = "rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-400/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-white";

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("en-NG", { timeZone: "Africa/Lagos", day: "numeric", month: "short" });
const addDays = (date: string, n: number) => {
  const d = new Date(`${date}T12:00:00+01:00`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

export default function PromoteClient({
  storeName, storeLogo, planDiscount, planBoost, promotions, products, today, payment,
}: {
  storeName: string;
  storeLogo: string | null;
  planDiscount: boolean;
  planBoost: boolean;
  promotions: Row[];
  products: Product[];
  today: string;
  payment: string | null;
}) {
  const router = useRouter();
  const [kind, setKind] = useState<PromoKind>("featured_store");
  const [days, setDays] = useState<number>(7);
  const [startDate, setStartDate] = useState(today);
  const [state, setState] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [banner, setBanner] = useState({ title: "", subtitle: "", cta_label: "Shop now", image_url: "", bg_color: "#09090B", text_tone: "light" as "light" | "dark" });
  const [quote, setQuote] = useState<Quote | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    if (payment === "paid") toast.success("Payment received. Your promotion is booked.");
    else if (payment === "processing") toast("Payment is still processing. We'll book it as soon as Paystack confirms.");
    else if (payment === "failed") toast.error("The payment didn't go through. Nothing was charged.");
  }, [payment]);

  // Live price and free spots for the chosen dates
  useEffect(() => {
    const t = setTimeout(async () => {
      try {
        const qs = new URLSearchParams({ quote: "1", kind, days: String(days), startDate, ...(state ? { state } : {}) });
        const res = await fetch(`/api/promotions?${qs}`);
        const data = await res.json();
        if (!res.ok) {
          setQuote(null);
          setQuoteError(data.error ?? "Couldn't price that");
        } else {
          setQuote(data);
          setQuoteError(null);
        }
      } catch {
        setQuoteError("Couldn't reach Duka");
      }
    }, 250);
    return () => clearTimeout(t);
  }, [kind, days, startDate, state]);

  const local = promoPrice(kind, days, planDiscount);
  const price = quote ?? { ...local, planDiscount, spotsLeft: PROMOS[kind].capacity, starts: "", ends: "" };
  const soldOut = quote ? quote.spotsLeft < 1 : false;

  const missing = useMemo(() => {
    if (kind === "promoted_products" && picked.length === 0) return "Choose the products to promote.";
    if (kind === "home_banner" && banner.title.trim().length < 3) return "Give your banner a title.";
    if (kind === "home_banner" && !banner.image_url) return "Upload a banner picture.";
    return null;
  }, [kind, picked, banner]);

  async function book() {
    if (missing) return toast.error(missing);
    setBusy("book");
    try {
      const res = await fetch("/api/promotions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind,
          days,
          startDate,
          state: state || null,
          productIds: kind === "promoted_products" ? picked : [],
          banner: kind === "home_banner" ? banner : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Couldn't book that");
      if (data.authorization_url) window.location.href = data.authorization_url;
      else router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't book that");
      setBusy(null);
    }
  }

  async function act(id: string, action: "pay" | "cancel") {
    setBusy(id);
    try {
      const res = await fetch(`/api/promotions/${id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Something went wrong");
      if (data.authorization_url) {
        window.location.href = data.authorization_url;
        return;
      }
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong");
    }
    setBusy(null);
  }

  const togglePick = (id: string) =>
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= MAX_PROMO_PRODUCTS ? (toast.error(`Up to ${MAX_PROMO_PRODUCTS} products`), p) : [...p, id]));

  const live = promotions.filter((p) => promoPhase(p) === "live");
  const totals = promotions.reduce((a, p) => ({ views: a.views + p.views, clicks: a.clicks + p.clicks }), { views: 0, clicks: 0 });

  return (
    <div className="mx-auto max-w-6xl space-y-5 pb-8 pt-2 lg:pt-0">
      <div className="flex flex-col gap-1">
        <h1 className="flex items-center gap-2 text-xl font-bold text-zinc-900 dark:text-white">
          <Megaphone className="h-5 w-5 text-orange-500" /> Promote
        </h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">Put {storeName} in front of shoppers browsing the Duka app. Pay once, no subscription.</p>
      </div>

      {/* Plan perks */}
      <div className={cn("flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center", planDiscount || planBoost ? "border-emerald-200 bg-emerald-50/60 dark:border-emerald-500/20 dark:bg-emerald-500/5" : "border-orange-200 bg-orange-50/60 dark:border-orange-500/20 dark:bg-orange-500/5")}>
        <Sparkles className={cn("h-5 w-5 shrink-0", planDiscount || planBoost ? "text-emerald-600" : "text-orange-500")} />
        <div className="flex-1 text-sm">
          {planDiscount || planBoost ? (
            <>
              <p className="font-semibold text-zinc-900 dark:text-white">Your plan&apos;s Duka app perks</p>
              <p className="text-zinc-600 dark:text-zinc-300">
                {[planBoost && "your store ranks higher on Home, Nearby and search", planDiscount && `${PLAN_PROMO_DISCOUNT}% off every promotion`].filter(Boolean).join(" · ")}
              </p>
            </>
          ) : (
            <>
              <p className="font-semibold text-zinc-900 dark:text-white">Paid plans get more from the Duka app</p>
              <p className="text-zinc-600 dark:text-zinc-300">Rank higher on Home, Nearby and search, and save {PLAN_PROMO_DISCOUNT}% on every promotion.</p>
            </>
          )}
        </div>
        {!(planDiscount || planBoost) && (
          <Link href="/dashboard/billing" className="rounded-xl bg-zinc-900 px-4 py-2 text-center text-sm font-semibold text-white dark:bg-white dark:text-black">
            See plans
          </Link>
        )}
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        {/* ── Booking ──────────────────────────────────────────── */}
        <section className="space-y-5 rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <div>
            <h2 className="mb-3 text-sm font-semibold text-zinc-900 dark:text-white">1. What to promote</h2>
            <div className="grid gap-2 sm:grid-cols-3">
              {PROMO_KINDS.map((k) => {
                const P = PROMOS[k];
                const Icon = KIND_ICON[k];
                const on = k === kind;
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setKind(k)}
                    aria-pressed={on}
                    className={cn(
                      "flex flex-col gap-2 rounded-xl border p-3 text-left transition",
                      on ? "border-orange-500 bg-orange-50 ring-1 ring-orange-500 dark:bg-orange-500/10" : "border-zinc-200 hover:border-zinc-300 dark:border-zinc-700",
                    )}
                  >
                    <span className="flex items-center justify-between">
                      <Icon className={cn("h-5 w-5", on ? "text-orange-600" : "text-zinc-500")} />
                      {on && <Check className="h-4 w-4 text-orange-600" />}
                    </span>
                    <span className="text-sm font-semibold text-zinc-900 dark:text-white">{P.label}</span>
                    <span className="text-xs leading-snug text-zinc-500 dark:text-zinc-400">{P.pitch}</span>
                    <span className="mt-auto text-xs font-semibold text-zinc-900 dark:text-white">
                      {formatPrice(P.dailyPrice)}<span className="font-normal text-zinc-500"> / day</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {kind === "promoted_products" && (
            <div>
              <h2 className="mb-1 text-sm font-semibold text-zinc-900 dark:text-white">Choose up to {MAX_PROMO_PRODUCTS} products</h2>
              <p className="mb-3 text-xs text-zinc-500">Only products with a photo can be promoted. Sold-out products pause automatically.</p>
              {products.length === 0 ? (
                <p className="rounded-xl bg-zinc-50 p-4 text-sm text-zinc-500 dark:bg-zinc-800">Add products with photos first.</p>
              ) : (
                <div className="grid max-h-80 grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3">
                  {products.map((p) => {
                    const on = picked.includes(p.id);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => togglePick(p.id)}
                        aria-pressed={on}
                        className={cn("flex items-center gap-2 rounded-xl border p-2 text-left", on ? "border-orange-500 bg-orange-50 dark:bg-orange-500/10" : "border-zinc-200 dark:border-zinc-700")}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={p.image ?? ""} alt="" className="h-10 w-10 shrink-0 rounded-lg object-cover" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-xs font-medium text-zinc-900 dark:text-white">{p.name}</span>
                          <span className="block text-xs text-zinc-500">{p.inStock ? formatPrice(p.price) : "Sold out"}</span>
                        </span>
                        {on && <Check className="h-4 w-4 shrink-0 text-orange-600" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {kind === "home_banner" && (
            <div className="space-y-3">
              <div>
                <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">Your banner</h2>
                <p className="text-xs text-zinc-500">Shown 2:1 at the top of Home, linking to your store. Keep the left half of the picture plain: your title sits there. The Duka team checks banners before they go live, usually within a day.</p>
              </div>
              <BannerPreview banner={banner} storeLogo={storeLogo} />
              <div className="grid gap-3 sm:grid-cols-[auto_1fr]">
                <ImageUpload value={banner.image_url} onChange={(url) => setBanner((b) => ({ ...b, image_url: url }))} label="Picture" />
                <div className="grid gap-2">
                  <input value={banner.title} maxLength={60} onChange={(e) => setBanner((b) => ({ ...b, title: e.target.value }))} placeholder="Title, e.g. New season sneakers" className={INPUT} />
                  <input value={banner.subtitle} maxLength={110} onChange={(e) => setBanner((b) => ({ ...b, subtitle: e.target.value }))} placeholder="One line under the title (optional)" className={INPUT} />
                  <div className="flex flex-wrap items-center gap-2">
                    <input value={banner.cta_label} maxLength={20} onChange={(e) => setBanner((b) => ({ ...b, cta_label: e.target.value }))} placeholder="Button" className={cn(INPUT, "w-36")} />
                    <label className="flex items-center gap-2 text-xs text-zinc-500">
                      Background
                      <input type="color" value={banner.bg_color} onChange={(e) => setBanner((b) => ({ ...b, bg_color: e.target.value }))} className="h-8 w-10 cursor-pointer rounded border border-zinc-200 dark:border-zinc-700" />
                    </label>
                    <div className="flex rounded-lg border border-zinc-200 p-0.5 text-xs dark:border-zinc-700">
                      {(["light", "dark"] as const).map((t) => (
                        <button key={t} type="button" onClick={() => setBanner((b) => ({ ...b, text_tone: t }))} className={cn("rounded-md px-2.5 py-1", banner.text_tone === t ? "bg-zinc-900 text-white dark:bg-white dark:text-black" : "text-zinc-500")}>
                          {t === "light" ? "Light text" : "Dark text"}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <h2 className="mb-2 text-sm font-semibold text-zinc-900 dark:text-white">2. How long</h2>
              <div className="flex flex-wrap gap-1.5">
                {PROMO_DAYS.map((d) => (
                  <button key={d} type="button" onClick={() => setDays(d)} className={cn("rounded-lg border px-3 py-1.5 text-sm font-medium", d === days ? "border-zinc-900 bg-zinc-900 text-white dark:border-white dark:bg-white dark:text-black" : "border-zinc-200 text-zinc-600 dark:border-zinc-700 dark:text-zinc-300")}>
                    {d} days
                  </button>
                ))}
              </div>
            </div>
            <label className="block">
              <span className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-zinc-900 dark:text-white"><CalendarDays className="h-4 w-4" /> Starts</span>
              <input type="date" value={startDate} min={today} max={addDays(today, 30)} onChange={(e) => setStartDate(e.target.value || today)} className={cn(INPUT, "w-full")} />
            </label>
            <label className="block">
              <span className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-zinc-900 dark:text-white"><MapPin className="h-4 w-4" /> Shown to</span>
              <select value={state} onChange={(e) => setState(e.target.value)} className={cn(INPUT, "w-full")}>
                <option value="">Shoppers all over Nigeria</option>
                {NG_STATES.map((s) => (
                  <option key={s} value={s}>Shoppers in {stateLabel(s)}</option>
                ))}
              </select>
            </label>
          </div>
        </section>

        {/* ── Summary ──────────────────────────────────────────── */}
        <aside className="h-fit space-y-3 rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5 lg:sticky lg:top-4 dark:border-zinc-800 dark:bg-zinc-900">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">Summary</h2>
          <dl className="space-y-1.5 text-sm">
            <div className="flex justify-between"><dt className="text-zinc-500">{PROMOS[kind].label}</dt><dd>{days} days</dd></div>
            <div className="flex justify-between"><dt className="text-zinc-500">Where</dt><dd className="text-right">{PROMOS[kind].where}</dd></div>
            {quote && (
              <div className="flex justify-between"><dt className="text-zinc-500">Runs</dt><dd>{fmtDate(quote.starts)} – {fmtDate(quote.ends)}</dd></div>
            )}
            <div className="flex justify-between"><dt className="text-zinc-500">{formatPrice(PROMOS[kind].dailyPrice)} × {days}</dt><dd>{formatPrice(price.list)}</dd></div>
            {price.discount > 0 && (
              <div className="flex justify-between text-emerald-600"><dt>Plan discount ({PLAN_PROMO_DISCOUNT}%)</dt><dd>−{formatPrice(price.discount)}</dd></div>
            )}
            <div className="flex justify-between border-t border-zinc-100 pt-2 text-base font-bold dark:border-zinc-800"><dt>Total</dt><dd>{formatPrice(price.total)}</dd></div>
          </dl>
          {quoteError ? (
            <p className="flex items-start gap-1.5 text-xs text-red-600"><CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {quoteError}</p>
          ) : soldOut ? (
            <p className="flex items-start gap-1.5 text-xs text-red-600"><CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Fully booked for these days. Try another start date.</p>
          ) : quote && quote.spotsLeft <= 2 ? (
            <p className="text-xs font-medium text-amber-600">Only {quote.spotsLeft} spot{quote.spotsLeft === 1 ? "" : "s"} left for these days.</p>
          ) : null}
          {!planDiscount && (
            <p className="flex items-center gap-1.5 text-xs text-zinc-500"><Lock className="h-3 w-3" /> {PLAN_PROMO_DISCOUNT}% off on paid plans. <Link href="/dashboard/billing" className="underline">Upgrade</Link></p>
          )}
          <button
            type="button"
            onClick={book}
            disabled={!!busy || soldOut || !!quoteError}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-orange-500 py-3 text-sm font-bold text-white hover:bg-orange-600 disabled:opacity-50"
          >
            {busy === "book" && <Loader2 className="h-4 w-4 animate-spin" />} Pay {formatPrice(price.total)} with Paystack
          </button>
          <p className="text-xs leading-relaxed text-zinc-500">
            Every sponsored spot is labelled “Sponsored” in the app. {PROMOS[kind].needsReview ? "If we can't approve your banner, you get a full refund." : "It starts as soon as payment is confirmed on the start date."}
          </p>
        </aside>
      </div>

      {/* ── History ──────────────────────────────────────────── */}
      <section className="rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 p-4 dark:border-zinc-800">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">Your promotions</h2>
          {promotions.length > 0 && (
            <p className="text-xs text-zinc-500">
              {live.length} live · {totals.views.toLocaleString()} shoppers saw them · {totals.clicks.toLocaleString()} tapped
            </p>
          )}
        </div>
        {promotions.length === 0 ? (
          <p className="p-6 text-center text-sm text-zinc-500">Nothing booked yet. Your first promotion shows up here with how many shoppers saw and tapped it.</p>
        ) : (
          <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {promotions.map((p) => {
              const phase = promoPhase(p);
              const Icon = KIND_ICON[p.kind];
              const ctr = p.views > 0 ? Math.round((p.clicks / p.views) * 1000) / 10 : null;
              return (
                <li key={p.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-50 dark:bg-orange-500/10"><Icon className="h-5 w-5 text-orange-600" /></span>
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-white">
                        {PROMOS[p.kind].label}
                        <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", PHASE_STYLE[phase])}>{PHASE_LABEL[phase]}</span>
                      </p>
                      <p className="truncate text-xs text-zinc-500">
                        {fmtDate(p.starts_at)} – {fmtDate(p.ends_at)} · {p.target_state ? stateLabel(p.target_state as never) : "All Nigeria"} · {formatPrice(Number(p.amount))}
                        {p.kind === "promoted_products" && ` · ${p.product_ids.length} product${p.product_ids.length === 1 ? "" : "s"}`}
                        {p.kind === "home_banner" && p.banner?.title && ` · “${p.banner.title}”`}
                      </p>
                      {phase === "rejected" && p.review_note && <p className="mt-1 text-xs text-red-600">Not approved: {p.review_note}. Your payment is being refunded.</p>}
                      {phase === "cancelled" && p.paid_at && p.review_note && <p className="mt-1 text-xs text-zinc-500">Stopped by Duka: {p.review_note}</p>}
                    </div>
                  </div>
                  {p.paid_at ? (
                    <div className="flex gap-4 text-xs">
                      <span className="flex items-center gap-1 text-zinc-600 dark:text-zinc-300"><Eye className="h-3.5 w-3.5" /> {p.views.toLocaleString()} saw</span>
                      <span className="flex items-center gap-1 text-zinc-600 dark:text-zinc-300"><MousePointerClick className="h-3.5 w-3.5" /> {p.clicks.toLocaleString()} tapped</span>
                      {ctr != null && <span className="font-semibold text-zinc-900 dark:text-white">{ctr}%</span>}
                    </div>
                  ) : phase === "awaiting_payment" && new Date(p.ends_at).getTime() > Date.now() ? (
                    <div className="flex gap-2">
                      <button type="button" disabled={busy === p.id} onClick={() => act(p.id, "pay")} className="rounded-lg bg-orange-500 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">Pay now</button>
                      <button type="button" disabled={busy === p.id} onClick={() => act(p.id, "cancel")} className="rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-semibold text-zinc-600 dark:border-zinc-700 dark:text-zinc-300">Cancel</button>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

function BannerPreview({ banner, storeLogo }: { banner: { title: string; subtitle: string; cta_label: string; image_url: string; bg_color: string; text_tone: "light" | "dark" }; storeLogo: string | null }) {
  const light = banner.text_tone === "light";
  return (
    <div className="relative aspect-[2/1] w-full max-w-md overflow-hidden rounded-2xl" style={{ backgroundColor: banner.bg_color }}>
      {banner.image_url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={banner.image_url} alt="" className="absolute inset-0 h-full w-full object-cover" />
      )}
      <div className="absolute inset-y-0 left-0 flex w-3/5 flex-col justify-center gap-1.5 p-4">
        <span className={cn("w-fit rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide", light ? "bg-white/20 text-white" : "bg-black/10 text-zinc-900")}>
          Sponsored
        </span>
        <p className={cn("text-lg font-extrabold leading-tight", light ? "text-white" : "text-zinc-900")}>{banner.title || "Your title here"}</p>
        {banner.subtitle && <p className={cn("text-xs", light ? "text-white/80" : "text-zinc-700")}>{banner.subtitle}</p>}
        <span className={cn("mt-1 flex w-fit items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold", light ? "bg-white text-zinc-900" : "bg-zinc-900 text-white")}>
          {storeLogo && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={storeLogo} alt="" className="h-4 w-4 rounded-full object-cover" />
          )}
          {banner.cta_label || "Visit store"}
        </span>
      </div>
      <span className="absolute bottom-2 right-2 flex items-center gap-1 rounded-full bg-black/40 px-2 py-0.5 text-[10px] text-white">
        <BadgeCheck className="h-3 w-3" /> Preview
      </span>
    </div>
  );
}
