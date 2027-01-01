import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { readSellerFlags } from "@/lib/seller-flags";
import { normalizeRole, type UserRole } from "@/components/shared/navbar/nav-links";

/**
 * Server-only helper: the normalized role for the current request, or null
 * for guests. Used by public pages to gate marketing CTAs (frontend
 * visibility only — never authorization). Legacy "customer"/"vendor "
 * spellings are mapped by normalizeRole().
 */
export async function getSessionRole(): Promise<UserRole | null> {
  const session = await auth.api.getSession({ headers: await headers() });
  const user = session?.user;
  if (!user) return null;
  // DB role first (fresh after admin role changes), session claim fallback.
  const flags = await readSellerFlags(user.id);
  return normalizeRole(flags.role) ?? normalizeRole(user.role as string | null);
}
