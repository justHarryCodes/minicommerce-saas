import { redirect } from "next/navigation";
import { verifyAdminSession } from "@/lib/admin-auth";
import { listVerifications } from "@/lib/store-trust";
import VerificationsClient from "./VerificationsClient";

export const dynamic = "force-dynamic";
export const metadata = { title: "Verifications" };

export default async function AdminVerificationsPage() {
  const admin = await verifyAdminSession();
  if (!admin) redirect("/admin/login");
  const [pending, reviewed] = await Promise.all([listVerifications("pending"), listVerifications("reviewed")]);
  return <VerificationsClient pending={JSON.parse(JSON.stringify(pending))} reviewed={JSON.parse(JSON.stringify(reviewed))} />;
}
