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

  const role = normalizeRole(u.role as string | null);
  if (!role) redirect("/");

  const flags =
    role !== "admin"
      ? await readSellerFlags(u.id)
      : { sellerStatus: null, sellerSuspended: false };

  const user: DashboardUser = {
    id: u.id,
    name: u.name,
    email: u.email,
    image: u.image ?? null,
    role,
    ...flags,
  };

  return <DashboardShell user={user}>{children}</DashboardShell>;
}
