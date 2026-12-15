import { NextResponse } from "next/server";
import { verifyAdminSession, type AdminUser } from "@/lib/admin-auth";

/** Any admin can review verification requests. */
export async function requireAdmin(): Promise<AdminUser | NextResponse> {
  const admin = await verifyAdminSession();
  return admin ?? NextResponse.json({ error: "Forbidden" }, { status: 403 });
}
