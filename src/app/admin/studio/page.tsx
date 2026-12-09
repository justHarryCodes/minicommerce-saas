import { redirect } from "next/navigation";
import { verifyAdminSession } from "@/lib/admin-auth";
import StudioClient from "./StudioClient";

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
          Posters, flyers, carousels and short animations (up to 60 seconds, no voice) to market Duka. Everything is made in your browser.
        </p>
      </div>
      <StudioClient />
    </div>
  );
}
