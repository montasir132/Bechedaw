import type { LucideIcon } from "lucide-react";
import {
  BarChart3,
  ClipboardList,
  CreditCard,
  FileCheck2,
  Heart,
  KeyRound,
  LayoutDashboard,
  ListChecks,
  MessageSquareHeart,
  Package,
  Settings,
  ShoppingBag,
  Star,
  Users,
} from "lucide-react";
import type { SellerStatus, UserRole } from "@/components/shared/navbar/nav-links";

/**
 * The signed-in dashboard user, normalized server-side from the Better
 * session. `sellerStatus`/`sellerSuspended` come from the shared `user`
 * document (src/lib/seller-flags.ts), not from the auth session.
 */
export interface DashboardUser {
  id: string;
  name: string;
  email: string;
  image: string | null;
  role: UserRole;
  sellerStatus: SellerStatus | null;
  sellerSuspended: boolean;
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
 * whichever list matches the session role - kept in lockstep with the
 * navbar account menus (nav-links.ts#getAccountMenu):
 * - user:   buying tools (orders, wishlist, reviews, analytics, profile)
 * - seller: listing + sales tools (My Purchases reuses /dashboard/orders,
 *           analytics, reviews, subscription)
 * - admin:  platform management (users, sellers, listings, orders,
 *           subscriptions, payments, analytics, feedback, password resets)
 * Logout lives in the sidebar footer (all roles), not in these lists.
 */
export const DASHBOARD_NAV: Record<UserRole, DashboardNavItem[]> = {
  user: [
    { label: "Buyer Dashboard", href: "/dashboard", icon: LayoutDashboard },
    { label: "My Orders", href: "/dashboard/orders", icon: ShoppingBag },
    { label: "Wishlist", href: "/dashboard/wishlist", icon: Heart },
    { label: "Reviews", href: "/dashboard/reviews", icon: Star },
    { label: "Analytics", href: "/dashboard/analytics", icon: BarChart3 },
    { label: "Profile", href: "/dashboard/profile", icon: Settings },
  ],
  seller: [
    { label: "Seller Dashboard", href: "/dashboard", icon: LayoutDashboard },
    { label: "My Listings", href: "/dashboard/listings", icon: Package },
    { label: "My Sales", href: "/dashboard/seller-orders", icon: ClipboardList },
    { label: "My Purchases", href: "/dashboard/orders", icon: ShoppingBag },
    { label: "Analytics", href: "/dashboard/analytics", icon: BarChart3 },
    { label: "Reviews", href: "/dashboard/reviews", icon: Star },
    { label: "Subscription", href: "/dashboard/subscription", icon: CreditCard },
    { label: "Profile", href: "/dashboard/profile", icon: Settings },
  ],
  admin: [
    { label: "Admin Dashboard", href: "/dashboard", icon: LayoutDashboard },
    { label: "User Management", href: "/dashboard/users", icon: Users },
    { label: "Seller Management", href: "/dashboard/applications", icon: FileCheck2 },
    { label: "Listing Management", href: "/dashboard/moderation", icon: ListChecks },
    { label: "Orders", href: "/dashboard/all-orders", icon: ShoppingBag },
    { label: "Subscriptions", href: "/dashboard/subscriptions", icon: CreditCard },
    { label: "Payments", href: "/dashboard/payments", icon: CreditCard },
    { label: "Reviews", href: "/dashboard/reviews", icon: Star },
    { label: "Feedback", href: "/dashboard/feedback", icon: MessageSquareHeart },
    { label: "Analytics", href: "/dashboard/analytics", icon: BarChart3 },
    { label: "Password Resets", href: "/dashboard/password-resets", icon: KeyRound },
    { label: "Profile", href: "/dashboard/profile", icon: Settings },
  ],
};
