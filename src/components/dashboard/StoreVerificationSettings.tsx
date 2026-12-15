"use client";

// Settings -> Trust & verification. Earned badges are automatic; the
// Verified badge is optional: upload a CAC certificate or an owner ID and a
// Duka admin checks it by hand. The document is private and deleted after review.
import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { BadgeCheck, CalendarClock, CheckCircle2, Circle, Clock, FileUp, Loader2, Lock, PackageCheck, ShieldCheck, Star, Trophy, XCircle } from "lucide-react";
import type { StoreTrust, TrustBadge, VendorVerification } from "@/lib/store-trust";

type Rules = { topSellerDelivered: number; reliableMinOrders: number; reliableMaxCancelRate: number; reliableWindowDays: number; establishedDays: number; topRatedMinReviews: number; topRatedMinRating: number };
type View = VendorVerification & { trust: StoreTrust | null; rules: Rules };

const input = "w-full rounded-xl border border-surface-200 dark:border-surface-700 bg-white dark:bg-surface-950 px-3 py-2 text-sm text-surface-900 dark:text-white outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20";
const label = "mb-1.5 block text-sm font-medium text-surface-700 dark:text-surface-300";

export default function StoreVerificationSettings({ storeId }: { storeId: string }) {
  const [v, setV] = useState<View | null>(null);
  const [kind, setKind] = useState<"cac" | "id">("cac");
  const [businessName, setBusinessName] = useState("");
  const [regNumber, setRegNumber] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [sending, setSending] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch(`/api/stores/${storeId}/verification`)
      .then((r) => (r.ok ? r.json() : null))
      .then(setV)
      .catch(() => setV(null));
  }, [storeId]);

  async function submit() {
    if (!file) return toast.error("Choose your document");
    setSending(true);
    try {
      const fd = new FormData();
      fd.set("kind", kind);
      fd.set("businessName", businessName);
      if (kind === "cac") fd.set("regNumber", regNumber);
      fd.set("file", file);
      const res = await fetch(`/api/stores/${storeId}/verification`, { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Couldn't send");
      setV(data);
      setFile(null);
      toast.success("Sent. We'll email you once it's reviewed, usually within 2 working days.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't send");
    } finally {
      setSending(false);
    }
  }

  const has = (b: TrustBadge) => !!v?.trust?.badges.includes(b);
  const r = v?.rules;
  const earned = r
    ? [
        { id: "top_seller" as const, icon: Trophy, title: "Top seller", how: `${r.topSellerDelivered}+ orders delivered`, progress: `${v?.trust?.delivered ?? 0} delivered so far` },
        { id: "reliable" as const, icon: PackageCheck, title: "Reliable", how: `At least ${r.reliableMinOrders} orders in ${Math.round(r.reliableWindowDays / 30)} months, and under ${Math.round(r.reliableMaxCancelRate * 100)}% cancelled`, progress: "Mark orders Delivered when they arrive" },
        { id: "top_rated" as const, icon: Star, title: "Top rated", how: `${r.topRatedMinRating}+ stars from ${r.topRatedMinReviews}+ approved reviews`, progress: v?.trust?.reviews ? `${v.trust.rating ?? "–"}★ from ${v.trust.reviews} review${v.trust.reviews === 1 ? "" : "s"}` : "Ask happy customers to review" },
        { id: "established" as const, icon: CalendarClock, title: "On Duka 1+ year", how: "A year after you joined", progress: v?.trust ? `Joined in ${v.trust.since}` : "" },
      ]
    : [];
  const latest = v?.latest;
  const pending = latest?.status === "pending";

  return (
    <section className="bg-white dark:bg-surface-900 rounded-2xl border border-surface-100 dark:border-surface-800 p-6 space-y-5">
      <div>
        <h2 className="font-bold text-surface-900 dark:text-white flex items-center gap-2">
          <ShieldCheck className="w-4 h-4" /> Trust &amp; verification
        </h2>
        <p className="text-sm text-surface-500 dark:text-surface-400 mt-1">
          Badges shoppers see on your store in the Duka app. They help strangers trust you enough to pay.
        </p>
      </div>

      {!v ? (
        <div className="flex items-center gap-2 text-sm text-surface-500"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</div>
      ) : (
        <>
          <div>
            <p className="mb-2 text-sm font-semibold text-surface-900 dark:text-white">Earned automatically</p>
            <ul className="grid gap-2 sm:grid-cols-2">
              {earned.map((b) => (
                <li key={b.id} className={`rounded-xl border p-3 ${has(b.id) ? "border-green-200 bg-green-50 dark:border-green-500/30 dark:bg-green-500/10" : "border-surface-200 dark:border-surface-700"}`}>
                  <div className="flex items-center gap-2">
                    <b.icon className={`h-4 w-4 ${has(b.id) ? "text-green-600" : "text-surface-400"}`} />
                    <span className="text-sm font-semibold text-surface-900 dark:text-white">{b.title}</span>
                    {has(b.id) ? <CheckCircle2 className="ml-auto h-4 w-4 text-green-600" /> : <Circle className="ml-auto h-4 w-4 text-surface-300" />}
                  </div>
                  <p className="mt-1 text-xs text-surface-500 dark:text-surface-400">{b.how}</p>
                  {!has(b.id) && b.progress && <p className="mt-1 text-xs font-medium text-surface-600 dark:text-surface-300">{b.progress}</p>}
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl bg-surface-50 dark:bg-surface-800/50 p-4 space-y-4">
            <div className="flex items-start gap-3">
              <BadgeCheck className={`mt-0.5 h-5 w-5 shrink-0 ${v.verified_at ? "text-blue-600" : "text-surface-400"}`} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-surface-900 dark:text-white">Verified business (optional)</p>
                <p className="text-xs text-surface-500 dark:text-surface-400">
                  Your store shows anyway. Verified stores get a blue badge and rank a little higher in the app.
                </p>
              </div>
            </div>

            {v.verified_at ? (
              <p className="flex items-center gap-2 text-sm font-medium text-green-700 dark:text-green-400">
                <CheckCircle2 className="h-4 w-4" /> Verified since {new Date(v.verified_at).toLocaleDateString("en-NG", { day: "numeric", month: "long", year: "numeric" })}
              </p>
            ) : pending ? (
              <p className="flex items-center gap-2 text-sm text-amber-800 dark:text-amber-300">
                <Clock className="h-4 w-4" /> We&apos;re reviewing your {latest.kind === "cac" ? "CAC certificate" : "ID"} (sent {new Date(latest.submitted_at).toLocaleDateString("en-NG")}). We&apos;ll email you.
              </p>
            ) : (
              <>
                {latest?.status === "rejected" && (
                  <div className="flex gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span><strong>Last request not approved:</strong> {latest.note}. You can send a new document below.</span>
                  </div>
                )}
                <div className="flex gap-2">
                  {(["cac", "id"] as const).map((k) => (
                    <button key={k} type="button" onClick={() => setKind(k)} className={`flex-1 rounded-xl border p-3 text-left ${kind === k ? "border-amber-400 bg-amber-50 dark:bg-amber-500/10" : "border-surface-200 dark:border-surface-700"}`}>
                      <p className="text-sm font-semibold text-surface-900 dark:text-white">{k === "cac" ? "Registered business" : "Not registered yet"}</p>
                      <p className="text-xs text-surface-500 dark:text-surface-400">{k === "cac" ? "CAC certificate (RC or BN number)" : "Owner's NIN slip, driver's licence or passport"}</p>
                    </button>
                  ))}
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className={label}>{kind === "cac" ? "Business name on the certificate" : "Your full name on the ID"}</span>
                    <input className={input} value={businessName} onChange={(e) => setBusinessName(e.target.value)} maxLength={120} />
                  </label>
                  {kind === "cac" && (
                    <label className="block">
                      <span className={label}>RC / BN number</span>
                      <input className={input} value={regNumber} onChange={(e) => setRegNumber(e.target.value)} placeholder="e.g. RC 1234567" maxLength={40} />
                    </label>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="hidden" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
                  <button type="button" onClick={() => fileRef.current?.click()} className="flex items-center gap-2 rounded-xl border border-surface-200 px-3 py-2 text-sm font-semibold text-surface-700 hover:bg-white dark:border-surface-700 dark:text-surface-200 dark:hover:bg-surface-800">
                    <FileUp className="h-4 w-4" /> {file ? "Change file" : "Choose document"}
                  </button>
                  <span className="min-w-0 flex-1 truncate text-sm text-surface-500">{file ? file.name : "Photo or PDF, up to 5 MB"}</span>
                  <button type="button" onClick={submit} disabled={sending || !file || businessName.trim().length < 2} className="flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-bold text-black hover:bg-amber-300 disabled:opacity-50">
                    {sending && <Loader2 className="h-4 w-4 animate-spin" />} Send for review
                  </button>
                </div>
                <p className="flex items-start gap-1.5 text-xs text-surface-500 dark:text-surface-400">
                  <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Private: only Duka&apos;s team sees it, once, and it&apos;s deleted after review. Shoppers only ever see the badge.
                </p>
              </>
            )}
          </div>
        </>
      )}
    </section>
  );
}
