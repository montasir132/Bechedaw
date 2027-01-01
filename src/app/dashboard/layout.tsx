import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { readSellerFlags } from "@/lib/seller-flags";
import DashboardShell from "@/components/dashboard/DashboardShell";
import type { DashboardUser } from "@/components/dashboard/dashboard-nav";
import { normalizeRole } from "@/components/shared/navbar/nav-links";

/**
 * Shared dashboard layout for all three roles. Reads the existing Better Auth
 * session server-side (no JWT/middleware — role checks here are for routing
 * UX only; the backend must enforce authorization). Guests are sent to sign-in
 * with a safe return path. Seller state is read from the user document so the
 * top-bar account menu matches the navbar.
 */
export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await auth.api.getSession({ headers: await headers() });
  const u = session?.user;

  if (!u) redirect(`/sign-in?next=${encodeURIComponent("/dashboard")}`);

  // DB role wins over the session claim: an admin role change must take
  // effect on the next navigation, not after the 7-day cookie cache lapses.
  // (Display/routing only — the API re-reads the role from the DB itself.)
  const flags = await readSellerFlags(u.id);
  const role = normalizeRole(flags.role) ?? normalizeRole(u.role as string | null);
  if (!role) redirect("/");

  const user: DashboardUser = {
    id: u.id,
    name: u.name,
    email: u.email,
    image: u.image ?? null,
    role,
    sellerStatus: role === "admin" ? null : flags.sellerStatus,
    sellerSuspended: role === "admin" ? false : flags.sellerSuspended,
  };

  return <DashboardShell user={user}>{children}</DashboardShell>;
}
