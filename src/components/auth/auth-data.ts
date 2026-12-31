import type { Variants } from "motion/react";
import type { LucideIcon } from "lucide-react";
import { BadgeCheck, Package, Recycle, Search, ShieldCheck, Store, Tag, User } from "lucide-react";
import { dashboardPath, normalizeRole, type UserRole } from "@/components/shared/navbar/nav-links";

/* ------------------------------------------------------------------ */
/* Account types (public options only — Admin is never offered here)   */
/* ------------------------------------------------------------------ */

export type RoleOption = "user" | "seller";

export interface RoleCard {
  value: RoleOption;
  label: string;
  description: string;
  icon: LucideIcon;
}

export const ROLE_CARDS: readonly RoleCard[] = [
  {
    value: "user",
    label: "Buyer",
    description: "Browse pre-owned deals, buy safely and track your orders.",
    icon: User,
  },
  {
    value: "seller",
    label: "I want to sell",
    description: "Create an account, then apply for seller approval before listing items.",
    icon: Store,
  },
];

/* ------------------------------------------------------------------ */
/* Brand panel content                                                 */
/* ------------------------------------------------------------------ */

export interface BrandHighlight {
  id: string;
  title: string;
  description: string;
  icon: LucideIcon;
}

export const BRAND_HIGHLIGHTS: readonly BrandHighlight[] = [
  {
    id: "reuse",
    title: "Give Goods a Second Life",
    description: "Buy and sell pre-owned items instead of throwing them away.",
    icon: Recycle,
  },
  {
    id: "community",
    title: "A Trusted Community",
    description: "Verified sellers, moderated listings and honest reviews.",
    icon: ShieldCheck,
  },
  {
    id: "simple",
    title: "Simple to Use",
    description: "List in minutes, check out securely and get paid.",
    icon: Package,
  },
];

/** Highlights shown on the sign-in brand panel. */
export const SIGN_IN_HIGHLIGHTS: readonly BrandHighlight[] = [
  {
    id: "discover",
    title: "Discover Local Deals",
    description: "Search thousands of pre-owned items near you.",
    icon: Search,
  },
  {
    id: "orders",
    title: "Track Every Order",
    description: "Follow your purchases from checkout to delivery.",
    icon: BadgeCheck,
  },
  {
    id: "sell",
    title: "Sell What You Don't Need",
    description: "Turn unused goods into cash with a few taps.",
    icon: Tag,
  },
];

/* ------------------------------------------------------------------ */
/* Password rules — mirrors the server policy                          */
/* (Better Auth enforces minPasswordLength: 8 by default)              */
/* ------------------------------------------------------------------ */

export interface PasswordRule {
  id: string;
  label: string;
  test: (value: string) => boolean;
}

export const PASSWORD_RULES: readonly PasswordRule[] = [
  { id: "length", label: "At least 8 characters", test: (value) => value.length >= 8 },
  { id: "uppercase", label: "One uppercase letter", test: (value) => /[A-Z]/.test(value) },
  { id: "lowercase", label: "One lowercase letter", test: (value) => /[a-z]/.test(value) },
];

export interface PasswordStrength {
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
  barClass: string;
  textClass: string;
}

export function getPasswordStrength(value: string): PasswordStrength {
  const passed = PASSWORD_RULES.filter((rule) => rule.test(value)).length;
  const score = Math.min(4, passed + (value.length >= 12 ? 1 : 0)) as PasswordStrength["score"];
  switch (score) {
    case 0:
      return { score, label: "Too weak", barClass: "bg-danger", textClass: "text-danger" };
    case 1:
      return { score, label: "Weak", barClass: "bg-danger", textClass: "text-danger" };
    case 2:
      return { score, label: "Fair", barClass: "bg-secondary", textClass: "text-secondary" };
    case 3:
      return { score, label: "Good", barClass: "bg-primary", textClass: "text-primary" };
    default:
      return { score: 4, label: "Strong", barClass: "bg-success", textClass: "text-success" };
  }
}

/* ------------------------------------------------------------------ */
/* Sign-up form model + validation                                     */
/* ------------------------------------------------------------------ */

export interface SignUpValues {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
  image: string;
  role: RoleOption | "";
}

export type SignUpErrors = Partial<Record<keyof SignUpValues, string>>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateSignUp(values: SignUpValues): SignUpErrors {
  const errors: SignUpErrors = {};

  const name = values.name.trim();
  if (!name) errors.name = "Enter your full name.";
  else if (name.length < 2) errors.name = "Full name must be at least 2 characters.";

  const email = values.email.trim();
  if (!email) errors.email = "Enter your email address.";
  else if (!EMAIL_PATTERN.test(email)) errors.email = "Enter a valid email address, like name@example.com.";

  if (!values.password) errors.password = "Create a password.";
  else if (PASSWORD_RULES.some((rule) => !rule.test(values.password)))
    errors.password = "Your password must meet all the requirements below.";

  // Confirm field: required and must match. Client-side only — Better Auth
  // still owns the real password policy on the server.
  if (!values.confirmPassword) errors.confirmPassword = "Confirm your password.";
  else if (values.confirmPassword !== values.password)
    errors.confirmPassword = "Passwords do not match.";

  const image = values.image.trim();
  if (image) {
    try {
      const parsed = new URL(image);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") throw new Error("unsupported protocol");
    } catch {
      errors.image = "Enter a full URL starting with http:// or https://.";
    }
  }

  if (!values.role) errors.role = "Choose an account type.";

  return errors;
}

/* ------------------------------------------------------------------ */
/* Sign-in form model + validation                                     */
/* ------------------------------------------------------------------ */

export interface SignInValues {
  email: string;
  password: string;
  rememberMe: boolean;
}

export type SignInErrors = Partial<Record<keyof SignInValues, string>>;

export function validateSignIn(values: SignInValues): SignInErrors {
  const errors: SignInErrors = {};

  const email = values.email.trim();
  if (!email) errors.email = "Enter your email address.";
  else if (!EMAIL_PATTERN.test(email)) errors.email = "Enter a valid email address, like name@example.com.";

  if (!values.password) errors.password = "Enter your password.";

  return errors;
}

/* ------------------------------------------------------------------ */
/* Post-login redirect helpers                                         */
/* ------------------------------------------------------------------ */

/** True now that the shared role-conditional /dashboard routes ship. */
const DASHBOARD_ROUTES_READY: boolean = true;

/**
 * Only same-origin paths are honoured: the value must start with a single
 * "/" and must not smuggle a protocol ("//evil.com") or a backslash variant
 * ("/\evil.com"). Absolute URLs and control characters are rejected.
 */
export function getSafeRedirect(raw: string | string[] | undefined | null): string | null {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value) return null;
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return null;
  for (const char of value) {
    if (char.charCodeAt(0) < 0x20) return null;
  }
  return value;
}

/**
 * Narrows an untrusted role value (e.g. from the DB) to a known role.
 * Delegates to nav-links#normalizeRole, which also maps the legacy
 * PizzaHub spellings ("customer", "vendor " with a trailing space).
 */
export { normalizeRole };

/**
 * Where to go after a successful login:
 * 1. An explicitly requested internal destination (`?next=`) wins.
 * 2. Otherwise the role-based dashboard from nav-links.ts#dashboardPath —
 *    all roles share /dashboard today, which renders the role-conditional
 *    overview; unknown roles fall back to the homepage.
 */
export function resolvePostLoginPath(requestedNext: string | null, role: UserRole | null): string {
  if (requestedNext) return requestedNext;
  const roleDashboard = dashboardPath(role);
  return DASHBOARD_ROUTES_READY ? roleDashboard ?? "/" : "/";
}

/* ------------------------------------------------------------------ */
/* Shared styling (matches the contact form's design system)           */
/* ------------------------------------------------------------------ */

// The bottom "ledge" shadow is adapted from Uiverse's push-style inputs:
// it collapses when the field is focused so the input feels pressed.
export const inputCls =
  "h-12 w-full rounded-xl border border-border bg-card px-3.5 text-[15px] text-foreground outline-none " +
  "shadow-[0_3px_0_0_var(--border)] transition-all duration-200 placeholder:text-muted-foreground/70 " +
  "focus:translate-y-px focus:border-primary focus:shadow-none focus:ring-4 focus:ring-primary/15 " +
  "aria-[invalid=true]:border-danger aria-[invalid=true]:focus:ring-danger/15";

export const labelCls = "mb-1.5 block text-sm font-bold";
export const errorTextCls = "mt-1.5 flex items-center gap-1.5 text-sm text-danger";
export const focusRingCls = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

/* ------------------------------------------------------------------ */
/* Motion variants                                                     */
/* ------------------------------------------------------------------ */

export const staggerContainer: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.07, delayChildren: 0.05 } },
};

export const fieldVariants: Variants = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] } },
};
