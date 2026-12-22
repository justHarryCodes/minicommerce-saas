import { redirect } from "next/navigation";
import AnnouncementBanner from "@/components/dashboard/AnnouncementBanner";
import { headers } from "next/headers";
import { verifySession } from "@/lib/auth";
import { getStoreAccess, pausedMembershipStore } from "@/lib/access";
import { allowedPath, ROLE_LABEL } from "@/lib/access-shared";
import { getEffectivePlan, getStoreFeatures } from "@/lib/plan";
import { Sidebar } from "@/components/dashboard/Sidebar";
import Topbar from "@/components/dashboard/Topbar";
import DashboardBottomNav from "@/components/dashboard/DashboardBottomNav";
import TutorialBanner from "@/components/dashboard/TutorialBanner";
import AppBanner from "@/components/dashboard/AppBanner";
import DukaAssistant from "@/components/dashboard/assistant/DukaAssistant";
import DashboardFrame from "@/components/dashboard/DashboardFrame";
import FeedbackSurvey from "@/components/dashboard/FeedbackSurvey";
import { queryOne } from "@/lib/db";
import { getStoreUrl } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await verifySession();
  if (!user) redirect("/auth/login");

  // The store this person works in: their own, else one they're a team member of
  const [access, headersList] = await Promise.all([getStoreAccess(user), headers()]);
  if (!access) redirect((await pausedMembershipStore(user)) ? "/team/paused" : "/onboarding");
  const { store, role } = access;

  const pathname = headersList.get("x-pathname") ?? "";

  // Team members only ever see the areas their role allows
  if (role !== "owner" && pathname && !allowedPath(role, pathname)) {
    redirect("/dashboard/orders");
  }

  const [effectivePlan, features, attention] = await Promise.all([
    getEffectivePlan(store.id),
    getStoreFeatures(store.id),
    // Sidebar badge: orders waiting on the store (new, or a transfer to confirm)
    queryOne<{ n: number }>(
      `SELECT COUNT(*)::int AS n FROM orders
       WHERE store_id = $1 AND (order_status = 'pending' OR payment_status = 'pending_confirmation')`,
      [store.id]
    ).catch(() => null),
  ]);

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950">
      <Sidebar
        store={{
          name: store.name,
          slug: store.slug,
          logoUrl: store.logoUrl ?? store.logo_url,
          customDomain: store.customDomain ?? store.custom_domain ?? null,
        }}
        isPro={effectivePlan.isPro}
        role={role}
        features={[...features]}
        badges={{ "/dashboard/orders": attention?.n ?? 0 }}
      />

      {/* Main — offset by the sidebar (full or icon rail) on desktop */}
      <DashboardFrame>
        <Topbar user={user} store={store} role={role} />
        {/* Phones: clear the 52px header and the tab bar (plus the iPhone home bar) */}
        <main className="mx-auto w-full max-w-[1600px] flex-1 px-3 pb-[calc(84px+env(safe-area-inset-bottom))] pt-14 sm:px-4 lg:px-5 lg:pb-6 lg:pt-4">
          {role === "owner" ? (
            <>
              <TutorialBanner />
              {/* Post-signup feedback survey (asks the server whether it's due) */}
              <FeedbackSurvey />
            </>
          ) : (
            <p className="mb-4 mt-4 lg:mt-0 text-xs text-zinc-500 dark:text-zinc-400">
              Signed in as <span className="font-semibold text-zinc-800 dark:text-zinc-200">{ROLE_LABEL[role]}</span> at {store.name}
            </p>
          )}
          <AppBanner />
          {/* Duka announcements (admin campaigns) */}
          <AnnouncementBanner storeId={store.id} />
          {children}
          <DukaAssistant storeId={store.id} storeName={store.name} firstName={(user.displayName ?? "").trim().split(/s+/)[0] || undefined} />
        </main>
      </DashboardFrame>

      {/* Phone tab bar + create sheet */}
      <DashboardBottomNav
        role={role}
        badges={{ orders: attention?.n ?? 0 }}
        store={{
          name: store.name,
          slug: store.slug,
          logoUrl: store.logoUrl ?? store.logo_url,
          url: getStoreUrl(store.slug, store.customDomain ?? store.custom_domain),
        }}
      />
    </div>
  );
}
