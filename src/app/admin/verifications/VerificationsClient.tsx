"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { BadgeCheck, CheckCircle2, ExternalLink, FileText, Loader2, ShieldOff, XCircle } from "lucide-react";
import type { AdminVerificationRow } from "@/lib/store-trust";

const date = (d: string | null) => (d ? new Date(d).toLocaleString("en-NG", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "");
const rootDomain = (process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "dukanigeria.com").replace(/^www\./, "");

export default function VerificationsClient({ pending, reviewed }: { pending: AdminVerificationRow[]; reviewed: AdminVerificationRow[] }) {
  const router = useRouter();
  const [tab, setTab] = useState<"pending" | "reviewed">("pending");
  const [busy, setBusy] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [note, setNote] = useState("");

  async function review(id: string, approve: boolean) {
    setBusy(id);
    try {
      const res = await fetch(`/api/admin/verifications/${id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ approve, note: approve ? null : note }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Couldn't save");
      toast.success(approve ? "Verified. The vendor has been emailed." : "Rejected. The vendor has been emailed the reason.");
      setRejecting(null);
      setNote("");
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't save");
    } finally {
      setBusy(null);
    }
  }

  async function revoke(storeId: string, name: string) {
    const reason = window.prompt(`Remove ${name}'s Verified badge? Give a reason (kept in the audit log):`);
    if (!reason || reason.trim().length < 5) return;
    setBusy(storeId);
    try {
      const res = await fetch("/api/admin/verifications/revoke", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ storeId, reason }) });
      if (!res.ok) throw new Error("Couldn't remove");
      toast.success("Badge removed");
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't remove");
    } finally {
      setBusy(null);
    }
  }

  const rows = tab === "pending" ? pending : reviewed;

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div>
        <h1 className="text-xl font-bold text-surface-900 dark:text-white">Store verification</h1>
        <p className="text-sm text-surface-500 dark:text-surface-400">
          Check the document matches the store: the business name (and RC/BN number on CAC certificates), or the owner&apos;s name on an ID. Documents are deleted as soon as you approve or reject.
        </p>
      </div>

      <div className="flex w-fit rounded-xl border border-surface-200 p-0.5 dark:border-surface-700">
        {(["pending", "reviewed"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`rounded-lg px-3 py-1.5 text-sm font-medium ${tab === t ? "bg-surface-900 text-white dark:bg-white dark:text-black" : "text-surface-500"}`}>
            {t === "pending" ? `To review (${pending.length})` : "Reviewed"}
          </button>
        ))}
      </div>

      {rows.length === 0 ? (
        <p className="rounded-2xl border border-surface-100 bg-white p-8 text-center text-sm text-surface-500 dark:border-surface-800 dark:bg-surface-900">
          {tab === "pending" ? "Nothing to review." : "No reviewed requests yet."}
        </p>
      ) : (
        <ul className="space-y-3">
          {rows.map((v) => (
            <li key={v.id} className="rounded-2xl border border-surface-100 bg-white p-4 dark:border-surface-800 dark:bg-surface-900">
              <div className="flex flex-wrap items-start gap-3">
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 font-semibold text-surface-900 dark:text-white">
                    {v.store_name}
                    {v.store_verified && <BadgeCheck className="h-4 w-4 text-blue-600" />}
                    <a href={`https://${v.store_slug}.${rootDomain}`} target="_blank" rel="noopener noreferrer" className="text-surface-400 hover:text-surface-700" title="Open store">
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </p>
                  <p className="text-xs text-surface-500">{v.store_email ?? "no email"} · sent {date(v.submitted_at)}</p>
                  <dl className="mt-2 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-3">
                    <div><dt className="text-xs text-surface-500">Document</dt><dd className="font-medium text-surface-800 dark:text-surface-200">{v.kind === "cac" ? "CAC certificate" : "Owner ID"}</dd></div>
                    <div><dt className="text-xs text-surface-500">{v.kind === "cac" ? "Business name" : "Name"}</dt><dd className="font-medium text-surface-800 dark:text-surface-200">{v.business_name}</dd></div>
                    {v.reg_number && <div><dt className="text-xs text-surface-500">RC / BN</dt><dd className="font-medium text-surface-800 dark:text-surface-200">{v.reg_number}</dd></div>}
                  </dl>
                  {v.status !== "pending" && (
                    <p className={`mt-2 flex items-center gap-1.5 text-sm ${v.status === "approved" ? "text-green-700 dark:text-green-400" : "text-red-700 dark:text-red-400"}`}>
                      {v.status === "approved" ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
                      {v.status === "approved" ? "Approved" : `Rejected: ${v.note}`} · {v.reviewed_by} · {date(v.reviewed_at)}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {v.has_document && (
                    <a href={`/api/admin/verifications/${v.id}/document`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 rounded-xl border border-surface-200 px-3 py-2 text-sm font-semibold text-surface-700 hover:bg-surface-50 dark:border-surface-700 dark:text-surface-200">
                      <FileText className="h-4 w-4" /> View document
                    </a>
                  )}
                  {v.status === "pending" && (
                    <>
                      <button onClick={() => review(v.id, true)} disabled={busy != null} className="flex items-center gap-1.5 rounded-xl bg-green-600 px-3 py-2 text-sm font-bold text-white hover:bg-green-700 disabled:opacity-50">
                        {busy === v.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />} Approve
                      </button>
                      <button onClick={() => { setRejecting(rejecting === v.id ? null : v.id); setNote(""); }} disabled={busy != null} className="flex items-center gap-1.5 rounded-xl border border-red-200 px-3 py-2 text-sm font-bold text-red-700 hover:bg-red-50 disabled:opacity-50 dark:border-red-500/30 dark:text-red-400">
                        <XCircle className="h-4 w-4" /> Reject
                      </button>
                    </>
                  )}
                  {v.status === "approved" && v.store_verified && (
                    <button onClick={() => revoke(v.store_id, v.store_name)} disabled={busy != null} className="flex items-center gap-1.5 rounded-xl border border-surface-200 px-3 py-2 text-sm font-semibold text-surface-600 hover:text-red-700 dark:border-surface-700">
                      <ShieldOff className="h-4 w-4" /> Remove badge
                    </button>
                  )}
                </div>
              </div>

              {rejecting === v.id && (
                <div className="mt-3 flex flex-wrap gap-2 border-t border-surface-100 pt-3 dark:border-surface-800">
                  <input
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    maxLength={500}
                    autoFocus
                    placeholder="Reason the vendor will see, e.g. the name doesn't match the store, or the photo is blurry"
                    className="min-w-0 flex-1 rounded-xl border border-surface-200 px-3 py-2 text-sm dark:border-surface-700 dark:bg-surface-950"
                  />
                  <button onClick={() => review(v.id, false)} disabled={busy != null || note.trim().length < 5} className="rounded-xl bg-red-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">
                    Send rejection
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
