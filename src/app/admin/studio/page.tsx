import { redirect } from "next/navigation";
import { verifyAdminSession } from "@/lib/admin-auth";
import StudioTabs from "./StudioTabs";

export const dynamic = "force-dynamic";
export const metadata = { title: "Studio" };

export default async function StudioPage() {
  const admin = await verifyAdminSession();
  if (!admin) redirect("/admin/login");
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-black" style={{ color: "var(--text-primary)" }}>Studio</h1>
        <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
          Market Duka on Instagram, X and TikTok. Generate endless posters by category (marketing, promos, onboarding, tips and more), or build infographics, carousels and voice-over Reels in the editor. Everything is made in your browser.
        </p>
      </div>
      <StudioTabs />
    </div>
  );
}
