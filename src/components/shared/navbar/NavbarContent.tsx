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
    // Maps legacy "customer"/"vendor " spellings to user/seller/admin.
    const role = normalizeRole(user.role as string | null);
    // sellerStatus/sellerSuspended live on the user document, not in the
    // Better Auth session — read them directly (admins never need them).
    const flags =
      role && role !== "admin"
        ? await readSellerFlags(user.id)
        : { sellerStatus: null, sellerSuspended: false };
    navUser = {
      name: user.name,
      image: user.image ?? null,
      role,
      ...flags,
    };
  }

  return (
    <>
      <DesktopNavbar user={navUser} />
      <MobileNavbar user={navUser} />
    </>
  );
}
