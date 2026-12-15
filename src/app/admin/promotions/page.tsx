import { redirect } from "next/navigation";
import { verifyAdminSession } from "@/lib/admin-auth";
import { adminPromotions } from "@/lib/promotions";
import PromotionsClient from "./PromotionsClient";

export const dynamic = "force-dynamic";
export const metadata = { title: "Promotions" };

export default async function AdminPromotionsPage() {
  const admin = await verifyAdminSession();
  if (!admin) redirect("/admin/login");
  const { review, recent } = await adminPromotions();
  return <PromotionsClient review={JSON.parse(JSON.stringify(review))} recent={JSON.parse(JSON.stringify(recent))} />;
}
