import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { readSellerFlags } from "@/lib/seller-flags";
import DesktopNavbar from "./DesktopNavbar";
import MobileNavbar from "./MobileNavbar";
import { normalizeRole, type NavUser } from "./nav-links";

export default async function NavbarContent() {
  const session = await auth.api.getSession({ headers: await headers() });
  const user = session?.user;

  let navUser: NavUser | null = null;
  if (user) {
    // Role/seller state live on the user document, not reliably in the
    // Better Auth session (7-day cookie cache can serve a stale role after
    // an admin change). DB wins; session claim is the fallback. Maps
    // legacy "customer"/"vendor " spellings to user/seller/admin.
    const flags = await readSellerFlags(user.id);
    const role = normalizeRole(flags.role) ?? normalizeRole(user.role as string | null);
    navUser = {
      name: user.name,
      image: user.image ?? null,
      role,
      sellerStatus: role === "admin" ? null : flags.sellerStatus,
      sellerSuspended: role === "admin" ? false : flags.sellerSuspended,
    };
  }

  return (
    <>
      <DesktopNavbar user={navUser} />
      <MobileNavbar user={navUser} />
    </>
  );
}
