import Link from "next/link";
import { redirect } from "next/navigation";
import { verifyAdminSession } from "@/lib/admin-auth";
import { listSiteLeads, siteLeadStats } from "@/lib/site-leads";
import VisitorLeadsClient from "./VisitorLeadsClient";

export const dynamic = "force-dynamic";
export const metadata = { title: "Website visitor leads" };

// Answers from the landing page's welcome guide. Visitors who left a WhatsApp
// number asked for a free setup plan: message them with it.
export default async function VisitorLeadsPage({ searchParams }: { searchParams: Promise<{ all?: string }> }) {
  if (!(await verifyAdminSession())) redirect("/admin/login");
  const all = (await searchParams).all === "1";
  const [leads, stats] = await Promise.all([listSiteLeads({ withContactOnly: !all }), siteLeadStats()]);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black" style={{ color: "var(--text-primary)" }}>Website visitors</h1>
          <p className="text-sm" style={{ color: "var(--text-muted)" }}>From the welcome questions on the home page. People with a number asked for a free setup plan.</p>
        </div>
        <div className="flex gap-2 text-[13px] font-semibold">
          <Link href="/admin/leads" className="rounded-lg border px-3 py-1.5" style={{ borderColor: "var(--border)", color: "var(--text-secondary)" }}>Store leads</Link>
          <Link href={all ? "/admin/leads/visitors" : "/admin/leads/visitors?all=1"} className="rounded-lg border px-3 py-1.5" style={{ borderColor: "var(--border)", color: "var(--text-secondary)" }}>
            {all ? "Only with a number" : "Show everyone who answered"}
          </Link>
        </div>
      </div>
      <VisitorLeadsClient leads={JSON.parse(JSON.stringify(leads))} stats={stats} />
    </div>
  );
}
