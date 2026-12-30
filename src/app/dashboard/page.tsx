"use client";

/** Role-conditional dashboard overview (HireLoop's role overview pattern). */

import BuyerOverview from "@/components/dashboard/buyer/BuyerOverview";
import SellerOverview from "@/components/dashboard/seller/SellerOverview";
import AdminOverview from "@/components/dashboard/admin/AdminOverview";
import { useDashboardUser } from "@/components/dashboard/dashboard-user";

export default function DashboardOverviewPage() {
  const user = useDashboardUser();

  if (user.role === "user") return <BuyerOverview />;
  if (user.role === "seller") return <SellerOverview />;
  return <AdminOverview />;
}
