import type { LucideIcon } from "lucide-react";
import {
  BarChart3,
  ClipboardList,
  CreditCard,
  FileCheck2,
  Heart,
  LayoutDashboard,
  ListChecks,
  Package,
  PlusCircle,
  Settings,
  ShoppingBag,
  Star,
  Tags,
  Users,
} from "lucide-react";
import type { UserRole } from "@/components/shared/navbar/nav-links";

/** The signed-in dashboard user, normalized server-side from the Better Auth session. */
export interface DashboardUser {
  id: string;
  name: string;
  email: string;
  image: string | null;
  role: UserRole;
}

export interface DashboardNavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

export const ROLE_LABELS: Record<UserRole, string> = {
  user: "Buyer",
  seller: "Seller",
  admin: "Admin",
};

/**
 * Role-specific sidebar navigation. One shared dashboard layout renders
 * whichever list matches the session role.
 * - user:   buying tools (orders, wishlist, reviews)
 * - seller: listing + order management (listings enter admin moderation)
 * - admin:  platform moderation, users, payments, analytics
 */
export const DASHBOARD_NAV: Record<UserRole, DashboardNavItem[]> = {
  user: [
    { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
    { label: "My Orders", href: "/dashboard/orders", icon: ShoppingBag },
    { label: "Wishlist", href: "/dashboard/wishlist", icon: Heart },
    { label: "My Reviews", href: "/dashboard/reviews", icon: Star },
    { label: "Profile", href: "/dashboard/profile", icon: Settings },
  ],
  seller: [
    { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
    { label: "My Listings", href: "/dashboard/listings", icon: Package },
    { label: "Add Listing", href: "/dashboard/listings/new", icon: PlusCircle },
    { label: "Orders", href: "/dashboard/seller-orders", icon: ClipboardList },
    { label: "Seller Application", href: "/dashboard/application", icon: FileCheck2 },
    { label: "Subscription", href: "/dashboard/subscription", icon: CreditCard },
    { label: "Profile", href: "/dashboard/profile", icon: Settings },
  ],
  admin: [
    { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
    { label: "Listing Moderation", href: "/dashboard/moderation", icon: ListChecks },
    { label: "Orders", href: "/dashboard/all-orders", icon: ShoppingBag },
    { label: "Seller Applications", href: "/dashboard/applications", icon: FileCheck2 },
    { label: "Users", href: "/dashboard/users", icon: Users },
    { label: "Payments", href: "/dashboard/payments", icon: CreditCard },
    { label: "Categories", href: "/dashboard/categories", icon: Tags },
    { label: "Reviews", href: "/dashboard/reviews", icon: Star },
    { label: "Analytics", href: "/dashboard/analytics", icon: BarChart3 },
    { label: "Profile", href: "/dashboard/profile", icon: Settings },
  ],
};
