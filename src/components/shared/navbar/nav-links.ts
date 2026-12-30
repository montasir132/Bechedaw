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

export interface NavUser {
  name: string;
  image: string | null;
  role: UserRole | null;
}

export interface NavItem {
  label: string;
  href: string;
}

export const publicNavLinks: readonly NavItem[] = [
  { label: "Home", href: "/" },
  { label: "Marketplace", href: "/marketplace" },
  { label: "Become a Seller", href: "/become-seller" },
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

export const accountItemClass =
  "flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium text-foreground outline-none transition-colors hover:bg-pink-light data-highlighted:bg-pink-light focus-visible:bg-pink-light data-disabled:opacity-50";

export const logoutItemClass =
  "flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium text-danger outline-none transition-colors hover:bg-danger/10 data-highlighted:bg-danger/10 focus-visible:bg-danger/10 data-disabled:opacity-50";
