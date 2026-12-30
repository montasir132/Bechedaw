import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import DesktopNavbar from "./DesktopNavbar";
import MobileNavbar from "./MobileNavbar";
import { normalizeRole, type NavUser } from "./nav-links";

export default async function NavbarContent() {
  const session = await auth.api.getSession({ headers: await headers() });
  const user = session?.user;

  const navUser: NavUser | null = user
    ? {
        name: user.name,
        image: user.image ?? null,
        // Maps legacy "customer"/"vendor " spellings to user/seller/admin.
        role: normalizeRole(user.role as string | null),
      }
    : null;

  return (
    <>
      <DesktopNavbar user={navUser} />
      <MobileNavbar user={navUser} />
    </>
  );
}
