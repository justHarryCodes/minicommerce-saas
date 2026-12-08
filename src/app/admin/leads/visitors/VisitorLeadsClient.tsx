"use client";

import { useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { Mail } from "lucide-react";
import SocialIcon from "@/components/SocialIcon";
import type { SiteLead } from "@/lib/site-leads";
import { CHANNEL_OPTIONS, OFFER_OPTIONS, PAIN_OPTIONS, PRODUCT_OPTIONS, SERVICE_OPTIONS, kindLabel, suggestedTheme } from "@/lib/site-leads-shared";

const label = (list: { id: string; emoji: string; label: string }[], id: string | null) => {
  const o = list.find((x) => x.id === id);
  return o ? `${o.emoji} ${o.label}` : "—";
};

const STATUS: { id: SiteLead["status"]; label: string; tone: string }[] = [
  { id: "new", label: "New", tone: "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300" },
  { id: "contacted", label: "Contacted", tone: "bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300" },
  { id: "converted", label: "Signed up", tone: "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300" },
  { id: "not_interested", label: "Not interested", tone: "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300" },
];

/** The first message to send, built from their answers. */
function planMessage(l: SiteLead): string {
  const kind = kindLabel({ what: l.what ?? undefined }).toLowerCase();
  const pain = PAIN_OPTIONS.find((p) => p.id === l.pain)?.label.toLowerCase();
  return `Hi! This is Duka 👋 You asked for a free setup plan for your ${kind} business${pain ? `, especially ${pain}` : ""}. Here's how to get selling this week:\n\n1. Create your free store: https://dukanigeria.com/auth/signup?theme=${suggestedTheme({ what: l.what ?? undefined })}\n2. Add your first 5 products with clear photos and prices\n3. Share your store link on your WhatsApp Status\n\nWant me to walk you through it?`;
}

export default function VisitorLeadsClient({ leads, stats }: { leads: SiteLead[]; stats: { visitors: number; answered: number; contacts: number; week: number } }) {
  const [rows, setRows] = useState(leads);

  async function setStatus(id: string, status: SiteLead["status"]) {
    const prev = rows;
    setRows((r) => r.map((x) => (x.id === id ? { ...x, status } : x)));
    const res = await fetch(`/api/admin/leads/site/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) }).catch(() => null);
    if (!res?.ok) {
      setRows(prev);
      toast.error("Couldn't update");
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-2 sm:grid-cols-4">
        {[
          ["Visitors who answered", stats.visitors],
          ["Told us what they sell", stats.answered],
          ["Left a number or email", stats.contacts],
          ["New contacts · 7 days", stats.week],
        ].map(([l, v]) => (
          <div key={l as string} className="rounded-xl border p-3" style={{ borderColor: "var(--border)", background: "var(--bg)" }}>
            <p className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: "var(--text-muted)" }}>{l}</p>
            <p className="text-2xl font-black" style={{ color: "var(--text-primary)" }}>{(v as number).toLocaleString()}</p>
          </div>
        ))}
      </div>

      {rows.length === 0 ? (
        <p className="rounded-xl border p-8 text-center text-sm" style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}>No visitors here yet.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border" style={{ borderColor: "var(--border)" }}>
          <table className="w-full min-w-[900px] text-[13px]">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wide" style={{ color: "var(--text-muted)" }}>
                <th className="px-3 py-2 font-semibold">When</th>
                <th className="px-3 py-2 font-semibold">Business</th>
                <th className="px-3 py-2 font-semibold">Sells on</th>
                <th className="px-3 py-2 font-semibold">Needs</th>
                <th className="px-3 py-2 font-semibold">Contact</th>
                <th className="px-3 py-2 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: "var(--border)" }}>
              {rows.map((l) => {
                const wa = l.contact_kind === "whatsapp" && l.contact ? `https://wa.me/${l.contact}?text=${encodeURIComponent(planMessage(l))}` : null;
                return (
                  <tr key={l.id} style={{ color: "var(--text-secondary)" }}>
                    <td className="whitespace-nowrap px-3 py-2.5">{new Date(l.created_at).toLocaleDateString("en-NG", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</td>
                    <td className="px-3 py-2.5">
                      <span className="block font-semibold" style={{ color: "var(--text-primary)" }}>{label([...PRODUCT_OPTIONS, ...SERVICE_OPTIONS], l.what)}</span>
                      <span className="text-[11.5px]" style={{ color: "var(--text-muted)" }}>{label(OFFER_OPTIONS, l.offer)}{l.source ? ` · via ${l.source}` : ""}</span>
                    </td>
                    <td className="px-3 py-2.5">{label(CHANNEL_OPTIONS, l.channel)}</td>
                    <td className="px-3 py-2.5">{label(PAIN_OPTIONS, l.pain)}</td>
                    <td className="px-3 py-2.5">
                      {l.contact ? (
                        <span className="flex flex-wrap items-center gap-2">
                          {wa ? (
                            <a href={wa} target="_blank" rel="noopener noreferrer" onClick={() => l.status === "new" && setStatus(l.id, "contacted")} className="inline-flex items-center gap-1.5 rounded-lg bg-[#25D366] px-2.5 py-1 text-[12px] font-bold text-white">
                              <SocialIcon name="whatsapp" size={14} label="" className="rounded-[3px]" /> Send plan
                            </a>
                          ) : (
                            <a href={`mailto:${l.contact}?subject=${encodeURIComponent("Your free Duka setup plan")}&body=${encodeURIComponent(planMessage(l))}`} className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-2.5 py-1 text-[12px] font-bold text-white dark:bg-white dark:text-zinc-900">
                              <Mail className="h-3.5 w-3.5" /> Email plan
                            </a>
                          )}
                          <span className="font-mono text-[12px]">{l.contact_kind === "whatsapp" ? `+${l.contact}` : l.contact}</span>
                          {l.store_slug && (
                            <Link href={`/store/${l.store_slug}`} target="_blank" className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10.5px] font-bold text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300">Has a store</Link>
                          )}
                        </span>
                      ) : (
                        <span style={{ color: "var(--text-muted)" }}>Didn&apos;t leave one</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      <select
                        value={l.status}
                        onChange={(e) => setStatus(l.id, e.target.value as SiteLead["status"])}
                        className={`rounded-full border-0 px-2.5 py-1 text-[12px] font-bold ${STATUS.find((s) => s.id === l.status)?.tone ?? ""}`}
                        aria-label="Status"
                      >
                        {STATUS.map((s) => (
                          <option key={s.id} value={s.id}>{s.label}</option>
                        ))}
                      </select>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
