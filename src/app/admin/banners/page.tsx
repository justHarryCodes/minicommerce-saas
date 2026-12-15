import { redirect } from "next/navigation";
import { verifyAdminSession } from "@/lib/admin-auth";
import { allPlacements } from "@/lib/banners";
import BannersAdminClient from "./BannersAdminClient";

export const dynamic = "force-dynamic";
export const metadata = { title: "App banners" };

export default async function AdminBannersPage() {
  const admin = await verifyAdminSession();
  if (!admin) redirect("/admin/login");
  const placements = await allPlacements();
  return <BannersAdminClient initial={JSON.parse(JSON.stringify(placements))} canEdit={admin.role === "super_admin"} />;
}
