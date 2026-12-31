import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { normalizeRole, type UserRole } from "@/components/shared/navbar/nav-links";

/**
 * Server-only helper: the normalized role for the current request, or null
 * for guests. Used by public pages to gate marketing CTAs (frontend
 * visibility only — never authorization). Legacy "customer"/"vendor "
 * spellings are mapped by normalizeRole().
 */
export async function getSessionRole(): Promise<UserRole | null> {
  const session = await auth.api.getSession({ headers: await headers() });
  return normalizeRole(session?.user.role as string | null);
}
