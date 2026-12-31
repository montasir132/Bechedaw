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
  LogOut,
  MessageSquareHeart,
  Package,
  Settings,
  ShoppingBag,
  Star,
  Users,
} from "lucide-react";

export type UserRole = "user" | "seller" | "admin";

/**
 * Canonical role from any stored value. Better Auth data still contains the
 * legacy PizzaHub spellings ("customer", "vendor " with a trailing space) —
 * map them at read time so old and new accounts behave identically.
 * Returns null for unknown/missing roles (treat as signed-out for gating).
 */
export function normalizeRole(raw: string | null | undefined): UserRole | null {
  const r = String(raw ?? "").trim().toLowerCase();
  if (r === "user" || r === "customer") return "user";
  if (r === "seller" || r === "vendor") return "seller";
  if (r === "admin") return "admin";
  return null;
}

/** Canonical `sellerStatus` values stored on the shared `user` document. */
export type SellerStatus = "approved" | "pending" | "rejected";

/**
 * Everything the nav needs to choose the right menus for one identity.
 * `sellerStatus`/`sellerSuspended` are read from the `user` collection
 * server-side (see src/lib/seller-flags.ts) — they are NOT Better Auth
 * session fields.
 */
export interface NavIdentity {
  role: UserRole | null;
  sellerStatus: SellerStatus | null;
  sellerSuspended: boolean;
}

export interface NavUser extends NavIdentity {
  name: string;
  image: string | null;
}

export interface NavItem {
  label: string;
  href: string;
}

/** Guest (signed out) → identity with no role and no application state. */
export function toNavIdentity(user: NavUser | null | undefined): NavIdentity {
  return {
    role: user?.role ?? null,
    sellerStatus: user?.sellerStatus ?? null,
    sellerSuspended: user?.sellerSuspended ?? false,
  };
}

/**
 * Public marketing nav (guests and every signed-in role start from this).
 * The seller entry is injected by getPublicNavLinks() between "Categories"
 * and "About", mirroring where "Become a Seller" sat before role gating.
 */
export const publicNavLinks: readonly NavItem[] = [
  { label: "Home", href: "/" },
  { label: "Browse Listings", href: "/marketplace" },
  { label: "Categories", href: "/#categories-heading" },
  { label: "About", href: "/about" },
  { label: "Contact", href: "/contact" },
];

export const accountPaths = {
  signIn: "/sign-in",
  signUp: "/sign-up",
  profile: "/dashboard/profile",
} as const;

/**
 * Every role shares the single `/dashboard` entry route — the dashboard
 * reads the role from the Better Auth session and renders the matching
 * navigation and overview.
 */
export function dashboardPath(role: UserRole | null): string | null {
  return role ? "/dashboard" : null;
}

/** True only for a fully approved, non-suspended seller account. */
function isApprovedSeller(identity: NavIdentity): boolean {
  return (
    identity.role === "seller" &&
    identity.sellerStatus === "approved" &&
    !identity.sellerSuspended
  );
}

/**
 * The single public "seller" entry for an identity:
 * - approved sellers and admins → none (hidden everywhere)
 * - applied, awaiting review    → "Seller Application — Pending"
 * - application rejected         → "Seller Application — Rejected"
 * - guests / never applied      → "Become a Seller"
 */
export function getSellerEntry(identity: NavIdentity): NavItem | null {
  if (identity.role === "admin") return null;
  if (isApprovedSeller(identity)) return null;
  if (identity.sellerStatus === "pending") {
    return { label: "Seller Application — Pending", href: "/dashboard/application" };
  }
  if (identity.sellerStatus === "rejected") {
    return { label: "Seller Application — Rejected", href: "/dashboard/application" };
  }
  // Never applied: only guests and plain buyers get the marketing entry.
  if (identity.role === null || identity.role === "user") {
    return { label: "Become a Seller", href: "/become-seller" };
  }
  return null;
}

/** Public nav links for an identity, including the seller entry (if any). */
export function getPublicNavLinks(identity: NavIdentity): NavItem[] {
  const entry = getSellerEntry(identity);
  if (!entry) return [...publicNavLinks];
  const at = publicNavLinks.findIndex((link) => link.href === "/about");
  return [...publicNavLinks.slice(0, at), entry, ...publicNavLinks.slice(at)];
}

export type AccountLinkItem = {
  kind: "link";
  label: string;
  href: string;
  icon: LucideIcon;
};

export type AccountLogoutItem = {
  kind: "logout";
  label: string;
  icon: LucideIcon;
};

/**
 * One entry in the account menu. `logout` is a first-class item so the
 * desktop dropdown and the mobile drawer render identical menus — each
 * shell keeps its own sign-out control but never diverges on what it shows.
 */
export type AccountMenuItem = AccountLinkItem | AccountLogoutItem;

const logoutItem: AccountLogoutItem = { kind: "logout", label: "Logout", icon: LogOut };

/**
 * Role-specific account menu. The single source of truth used by BOTH the
 * desktop dropdown (UserDropdown) and the mobile drawer (MobileNavDrawer):
 * - admin                → platform management
 * - approved seller      → listing/sales tools
 * - everyone else        → buyer tools
 */
export function getAccountMenu(identity: NavIdentity): AccountMenuItem[] {
  if (identity.role === "admin") {
    return [
      { kind: "link", label: "Admin Dashboard", href: "/dashboard", icon: LayoutDashboard },
      { kind: "link", label: "User Management", href: "/dashboard/users", icon: Users },
      { kind: "link", label: "Seller Management", href: "/dashboard/applications", icon: FileCheck2 },
      { kind: "link", label: "Listing Management", href: "/dashboard/moderation", icon: ListChecks },
      { kind: "link", label: "Orders", href: "/dashboard/all-orders", icon: ClipboardList },
      { kind: "link", label: "Subscriptions", href: "/dashboard/subscriptions", icon: CreditCard },
      { kind: "link", label: "Payments", href: "/dashboard/payments", icon: CreditCard },
      { kind: "link", label: "Reviews", href: "/dashboard/reviews", icon: Star },
      { kind: "link", label: "Feedback", href: "/dashboard/feedback", icon: MessageSquareHeart },
      { kind: "link", label: "Analytics", href: "/dashboard/analytics", icon: BarChart3 },
      { kind: "link", label: "Password Resets", href: "/dashboard/password-resets", icon: KeyRound },
      { kind: "link", label: "Profile", href: accountPaths.profile, icon: Settings },
      logoutItem,
    ];
  }

  if (isApprovedSeller(identity)) {
    return [
      { kind: "link", label: "Seller Dashboard", href: "/dashboard", icon: LayoutDashboard },
      { kind: "link", label: "My Listings", href: "/dashboard/listings", icon: Package },
      { kind: "link", label: "My Sales", href: "/dashboard/seller-orders", icon: ClipboardList },
      { kind: "link", label: "My Purchases", href: "/dashboard/orders", icon: ShoppingBag },
      { kind: "link", label: "Analytics", href: "/dashboard/analytics", icon: BarChart3 },
      { kind: "link", label: "Reviews", href: "/dashboard/reviews", icon: Star },
      { kind: "link", label: "Subscription", href: "/dashboard/subscription", icon: CreditCard },
      { kind: "link", label: "Profile", href: accountPaths.profile, icon: Settings },
      logoutItem,
    ];
  }

  return [
    { kind: "link", label: "Buyer Dashboard", href: "/dashboard", icon: LayoutDashboard },
    { kind: "link", label: "My Orders", href: "/dashboard/orders", icon: ShoppingBag },
    { kind: "link", label: "Wishlist", href: "/dashboard/wishlist", icon: Heart },
    { kind: "link", label: "Reviews", href: "/dashboard/reviews", icon: Star },
    { kind: "link", label: "Analytics", href: "/dashboard/analytics", icon: BarChart3 },
    { kind: "link", label: "Profile", href: accountPaths.profile, icon: Settings },
    logoutItem,
  ];
}

/**
 * Marketing "Become a Seller" CTAs on public pages (hero, about, footer).
 * Hidden only for signed-in sellers/admins — guests and buyers keep them.
 * Frontend visibility only; the backend still owns every role decision.
 */
export function shouldShowSellerCta(role: UserRole | null): boolean {
  return role !== "seller" && role !== "admin";
}

export const accountItemClass =
  "flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium text-foreground outline-none transition-colors hover:bg-pink-light data-highlighted:bg-pink-light focus-visible:bg-pink-light data-disabled:opacity-50";

export const logoutItemClass =
  "flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium text-danger outline-none transition-colors hover:bg-danger/10 data-highlighted:bg-danger/10 focus-visible:bg-danger/10 data-disabled:opacity-50";
