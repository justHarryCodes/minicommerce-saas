"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { CheckCircle2, ExternalLink, Loader2, Megaphone, Octagon, XCircle } from "lucide-react";
import { cn, formatPrice } from "@/lib/utils";
import { PHASE_LABEL, PROMOS, promoPhase } from "@/lib/promotions-shared";
import type { PromotionWithStats } from "@/lib/promotions";

const date = (d: string) => new Date(d).toLocaleDateString("en-NG", { timeZone: "Africa/Lagos", day: "numeric", month: "short" });
const rootDomain = (process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "dukanigeria.com").replace(/^www\./, "");

export default function PromotionsClient({ review, recent }: { review: PromotionWithStats[]; recent: PromotionWithStats[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [note, setNote] = useState("");

  async function act(id: string, action: "approve" | "reject" | "stop", why?: string) {
    setBusy(id);
    try {
      const res = await fetch(`/api/admin/promotions/${id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, note: why }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Couldn't save");
      toast.success(action === "approve" ? "Approved. The vendor has been emailed." : action === "reject" ? "Turned down. Refund the vendor in Paystack." : "Stopped.");
      setRejecting(null);
      setNote("");
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't save");
    } finally {
      setBusy(null);
    }
  }

  const revenue = recent.reduce((a, p) => a + (p.status === "rejected" ? 0 : Number(p.amount)), 0);

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 lg:p-6">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-bold text-zinc-900 dark:text-white"><Megaphone className="h-5 w-5 text-orange-500" /> Promotions</h1>
        <p className="text-sm text-zinc-500">Sponsored spots vendors booked in the Duka app. Banners need your approval; turned-down banners must be refunded in Paystack.</p>
      </div>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">Banners to review ({review.length})</h2>
        {review.length === 0 && <p className="rounded-xl border border-dashed border-zinc-200 p-6 text-center text-sm text-zinc-500 dark:border-zinc-700">Nothing waiting.</p>}
        {review.map((p) => {
          const b = p.banner;
          const light = b?.text_tone !== "dark";
          return (
            <div key={p.id} className="grid gap-4 rounded-2xl border border-zinc-200 bg-white p-4 md:grid-cols-[360px_1fr] dark:border-zinc-800 dark:bg-zinc-900">
              <div className="relative aspect-[2/1] overflow-hidden rounded-xl" style={{ backgroundColor: b?.bg_color ?? "#000" }}>
                {b?.image_url && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={b.image_url} alt="" className="absolute inset-0 h-full w-full object-cover" />
                )}
                <div className="absolute inset-y-0 left-0 flex w-3/5 flex-col justify-center gap-1 p-3">
                  <span className={cn("text-[10px] font-bold uppercase", light ? "text-white/80" : "text-zinc-700")}>Sponsored</span>
                  <p className={cn("text-base font-extrabold leading-tight", light ? "text-white" : "text-zinc-900")}>{b?.title}</p>
                  {b?.subtitle && <p className={cn("text-[11px]", light ? "text-white/80" : "text-zinc-700")}>{b.subtitle}</p>}
                </div>
              </div>
              <div className="flex flex-col gap-2 text-sm">
                <p className="font-semibold text-zinc-900 dark:text-white">
                  {p.store_name}{" "}
                  <a href={`https://${p.store_slug}.${rootDomain}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-normal text-zinc-500 underline">
                    store <ExternalLink className="h-3 w-3" />
                  </a>
                </p>
                <p className="text-xs text-zinc-500">
                  {p.days} days from {date(p.starts_at)} · {p.target_state ?? "All Nigeria"} · paid {formatPrice(Number(p.amount))}
                </p>
                {rejecting === p.id ? (
                  <div className="mt-auto space-y-2">
                    <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={500} placeholder="Reason the vendor will see, e.g. The picture contains another brand's logo." className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950" />
                    <div className="flex gap-2">
                      <button disabled={busy === p.id || note.trim().length < 5} onClick={() => act(p.id, "reject", note.trim())} className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">Turn down</button>
                      <button onClick={() => setRejecting(null)} className="rounded-lg border border-zinc-200 px-3 py-1.5 text-xs dark:border-zinc-700">Back</button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-auto flex gap-2">
                    <button disabled={busy === p.id} onClick={() => act(p.id, "approve")} className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">
                      {busy === p.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />} Approve
                    </button>
                    <button onClick={() => setRejecting(p.id)} className="flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-semibold text-red-600 dark:border-zinc-700">
                      <XCircle className="h-3.5 w-3.5" /> Turn down
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </section>

      <section className="rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center justify-between border-b border-zinc-100 p-4 dark:border-zinc-800">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">Paid in the last 60 days</h2>
          <p className="text-xs text-zinc-500">{formatPrice(revenue)} kept</p>
        </div>
        {recent.length === 0 ? (
          <p className="p-6 text-center text-sm text-zinc-500">No promotions yet.</p>
        ) : (
          <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {recent.map((p) => {
              const phase = promoPhase(p);
              return (
                <li key={p.id} className="flex flex-wrap items-center gap-3 p-4 text-sm">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-zinc-900 dark:text-white">{p.store_name} · {PROMOS[p.kind].label}</p>
                    <p className="text-xs text-zinc-500">
                      {date(p.starts_at)} – {date(p.ends_at)} · {p.target_state ?? "All Nigeria"} · {formatPrice(Number(p.amount))} · {p.views} saw · {p.clicks} tapped
                      {p.review_note && ` · ${p.review_note}`}
                    </p>
                  </div>
                  <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-semibold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                    {PHASE_LABEL[phase]}{phase === "rejected" ? " · refund due" : ""}
                  </span>
                  {(phase === "live" || phase === "upcoming") && (
                    <button
                      disabled={busy === p.id}
                      onClick={() => {
                        const why = window.prompt(`Stop ${p.store_name}'s ${PROMOS[p.kind].label.toLowerCase()}? Give a reason (the vendor sees it):`);
                        if (why && why.trim().length >= 5) void act(p.id, "stop", why.trim());
                      }}
                      className="flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1 text-xs text-red-600 dark:border-zinc-700"
                    >
                      <Octagon className="h-3 w-3" /> Stop
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
