import { redirect } from "next/navigation";
import { verifyAdminSession } from "@/lib/admin-auth";
import { feedbackFunnel, listFeedback } from "@/lib/vendor-feedback";
import FeedbackClient from "./FeedbackClient";

export const dynamic = "force-dynamic";
export const metadata = { title: "Vendor feedback" };

export default async function FeedbackPage() {
  if (!(await verifyAdminSession())) redirect("/admin/login");
  const [rows, funnel] = await Promise.all([listFeedback(), feedbackFunnel()]);
  return <FeedbackClient initial={JSON.parse(JSON.stringify(rows))} funnel={funnel} />;
}
