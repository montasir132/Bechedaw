import { ObjectId } from "mongodb";
import { getDatabase } from "@/lib/mongodb";
import type { SellerStatus } from "@/components/shared/navbar/nav-links";

/**
 * Server-only (never import from client components): reads the marketplace
 * seller fields off the shared `user` collection.
 *
 * Why not `auth.api.getSession()`? The Better Auth config (src/lib/auth.ts)
 * declares only `role` in `user.additionalFields`, and sessions are served
 * from a 7-day JWT cookie cache — so `sellerStatus`/`sellerSuspended` are
 * neither guaranteed to survive Better Auth's output parsing nor fresh
 * (an approval would not show up until the cache expired). Reading the
 * document directly matches what the Express server writes and approves.
 *
 * This is read-time UI visibility only — it never grants access; the
 * backend still authorizes every seller/admin action.
 */
export interface SellerFlags {
  sellerStatus: SellerStatus | null;
  sellerSuspended: boolean;
  /** Raw stored role (may be legacy "customer"/"vendor ") — callers
   *  normalize. Read fresh from the DB so an admin role change shows up
   *  immediately instead of waiting out the 7-day session cookie cache. */
  role: string | null;
}

const NO_FLAGS: SellerFlags = { sellerStatus: null, sellerSuspended: false, role: null };

/** Minimal shape of the fields we read - `type` (not `interface`) so the
 *  document satisfies the driver's `Document` constraint for typed queries. */
type UserRecord = {
  _id: ObjectId | string;
  sellerStatus?: unknown;
  sellerSuspended?: unknown;
  role?: unknown;
};

export async function readSellerFlags(userId: string): Promise<SellerFlags> {
  if (!userId) return NO_FLAGS;
  try {
    // Better Auth's Mongo adapter stores `_id` as an ObjectId; accept a
    // plain-string `_id` too so legacy documents still match.
    const _id = ObjectId.isValid(userId) ? new ObjectId(userId) : userId;
    const doc = await getDatabase()
      .collection<UserRecord>("user")
      .findOne({ $or: [{ _id }, { _id: userId }] }, { projection: { sellerStatus: 1, sellerSuspended: 1, role: 1 } });

    const raw = typeof doc?.sellerStatus === "string" ? doc.sellerStatus : null;
    const sellerStatus: SellerStatus | null =
      raw === "approved" || raw === "pending" || raw === "rejected" ? raw : null;

    return {
      sellerStatus,
      sellerSuspended: doc?.sellerSuspended === true,
      role: typeof doc?.role === "string" ? doc.role : null,
    };
  } catch {
    // Fail open to "never applied": nav falls back to the buyer entry and
    // the backend keeps enforcing the real state.
    return NO_FLAGS;
  }
}
