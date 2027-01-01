/**
 * Admin API calls for the dashboard pages owned by the admin agent.
 *
 * `src/lib/marketplace-api.ts` is off-limits (parallel agent), so anything
 * its exported helpers cannot do correctly against the server as it exists
 * today lives here — built only from its exported primitives (`url`, `withId`,
 * `normalizeListing`, `normalizeOrder`) plus menu-api's `authedRequest`.
 *
 * Verified against the bechedaw-server source:
 * - Every admin list route sits behind `verifyAdmin` (Bearer only), while
 *   marketplace-api's generic `fetchPage` fetches unauthenticated — so the
 *   list helpers below wrap the same endpoints/env vars in `authedRequest`.
 * - `reviewListing` / `reviewSellerApplication` read `body.decision` and
 *   `blockUser` reads `body.isBlocked`; marketplace-api sends `status` /
 *   `blocked`. The wrappers below send BOTH spellings so either contract
 *   works, and never mutate the shared file.
 * - `/getOrderDetails/:id` requires a Bearer token (marketplace-api's
 *   `fetchOrderDetails` sends none) → local authed copy.
 * - Category admin CRUD has no `NEXT_PUBLIC_*` env var; `url()` falls back to
 *   the path resolved against the static API base.
 */

import { ApiError, authedRequest, obj, str } from "@/lib/menu-api";
import {
  normalizeListing,
  normalizeOrder,
  url,
  withId,
  type AdminUser,
  type Listing,
  type Order,
  type PageResult,
  type Payment,
  type SellerApplication,
} from "@/lib/marketplace-api";

export type Query = Record<string, string | number | undefined>;

/* ----------------------------- http helpers ----------------------------- */

/** Authenticated GET against an env-configured endpoint with query params. */
async function authedGet(
  envVar: string,
  fallback: string,
  params: Query = {},
  signal?: AbortSignal
): Promise<unknown> {
  const base = url(envVar, fallback);
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== "") p.set(k, String(v));
  const qs = p.toString();
  return authedRequest(qs ? `${base}${base.includes("?") ? "&" : "?"}${qs}` : base, { signal });
}

/** Authenticated mutation (POST/PATCH/DELETE) with optional JSON body. */
async function authedSend(target: string, method: "POST" | "PATCH" | "DELETE", body?: unknown): Promise<unknown> {
  return authedRequest(target, {
    method,
    ...(body !== undefined
      ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }
      : {}),
  });
}

/** `{ message, data, total, page, limit, totalPages }` envelope → PageResult. */
function envelope(json: unknown): { items: unknown[]; total: number | null; page: number; totalPages: number | null } {
  const j = obj(json);
  const items = Array.isArray(j.data) ? (j.data as unknown[]) : [];
  const total = Number(j.total);
  const page = Number(j.page);
  const pages = Number(j.totalPages);
  return {
    items,
    total: Number.isFinite(total) ? total : null,
    page: Number.isFinite(page) && page > 0 ? page : 1,
    totalPages: Number.isFinite(pages) && pages > 0 ? pages : null,
  };
}

const apiMessage = (json: unknown) => str(obj(json).message) || "Done";

const notFound = (what: string) => new ApiError(`${what} not found.`, 404);

/* ------------------------------- listings ------------------------------- */

export type ModerationListing = Listing & { reviewMessage: string | null };

/** GET /getAllListings (admin) — same payload as marketplace-api plus `reviewMessage`. */
export async function fetchModerationListings(query: Query = {}, signal?: AbortSignal): Promise<PageResult<ModerationListing>> {
  const e = envelope(await authedGet("NEXT_PUBLIC_GET_ALL_LISTINGS_API_URL", "/getAllListings", query, signal));
  return {
    ...e,
    items: e.items
      .map((raw) => {
        const listing = normalizeListing(raw);
        return listing ? { ...listing, reviewMessage: str(obj(raw).reviewMessage) || null } : null;
      })
      .filter((x): x is ModerationListing => x !== null),
  };
}

/**
 * PATCH /reviewListing/:id — the service reads `body.decision`
 * ("approved" | "rejected" + optional note); `status` is sent as an alias so
 * the call also matches marketplace-api's documented body.
 */
export async function decideListing(id: string, decision: "approved" | "rejected", note?: string): Promise<string> {
  const json = await authedSend(withId(url("NEXT_PUBLIC_REVIEW_LISTING_API_URL", "/reviewListing"), id), "PATCH", {
    decision,
    status: decision,
    ...(note ? { message: note } : {}),
  });
  return apiMessage(json);
}

/* -------------------------------- orders -------------------------------- */

/** GET /getAllOrders (admin). */
export async function fetchAdminOrders(query: Query = {}, signal?: AbortSignal): Promise<PageResult<Order>> {
  const e = envelope(await authedGet("NEXT_PUBLIC_GET_ALL_ORDERS_API_URL", "/getAllOrders", query, signal));
  return {
    ...e,
    items: e.items.map(normalizeOrder).filter((x): x is Order => x !== null),
  };
}

/** GET /getOrderDetails/:id — requires the Bearer token (admin may read any order). */
export async function fetchAdminOrderDetails(id: string): Promise<Order> {
  const json = await authedRequest(withId(url("NEXT_PUBLIC_MARKETPLACE_GET_ORDER_DETAILS_API_URL", "/getOrderDetails"), id));
  const order = normalizeOrder(obj(json).data);
  if (!order) throw notFound("Order");
  return order;
}

/* ------------------------------- payments ------------------------------- */

/** Raw payment rows come back as Mongo docs (`_id`) — normalise to `Payment`. */
function normalizePayment(raw: unknown): Payment | null {
  const r = obj(raw);
  const id = str(r._id ?? r.id);
  if (!id) return null;
  return {
    id,
    orderId: str(r.orderId),
    amount: Number(r.amount) || 0,
    currency: str(r.currency) || "USD",
    status: str(r.status) || "unpaid",
    buyerName: str(r.buyerName) || null,
    sellerName: str(r.sellerName) || null,
    createdAt: str(r.createdAt) || null,
    paidAt: str(r.paidAt) || undefined,
  };
}

/** GET /getPayments (admin). */
export async function fetchAdminPayments(query: Query = {}, signal?: AbortSignal): Promise<PageResult<Payment>> {
  const e = envelope(await authedGet("NEXT_PUBLIC_GET_PAYMENTS_API_URL", "/getPayments", query, signal));
  return {
    ...e,
    items: e.items.map(normalizePayment).filter((x): x is Payment => x !== null),
  };
}

/* -------------------------------- users --------------------------------- */

/** GET /getUsers (admin) — server already normalises roles to user/seller/admin. */
export async function fetchAdminUsers(query: Query = {}, signal?: AbortSignal): Promise<PageResult<AdminUser>> {
  const e = envelope(await authedGet("NEXT_PUBLIC_GET_USERS_API_URL", "/getUsers", query, signal));
  return {
    ...e,
    items: e.items.map((raw) => {
      const r = obj(raw);
      return {
        id: str(r._id ?? r.id),
        name: str(r.name),
        email: str(r.email),
        role: str(r.role),
        sellerStatus: str(r.sellerStatus) || null,
        sellerSuspended: r.sellerSuspended === true,
        isBlocked: r.isBlocked === true || r.isBanned === true,
        isBanned: r.isBanned === true,
        createdAt: str(r.createdAt) || null,
        isPremium: r.isPremium === true,
        subscriptionPlan: str(r.subscriptionPlan) || null,
        subscriptionStatus: str(r.subscriptionStatus) || null,
        subscriptionExpiresAt: str(r.subscriptionExpiresAt) || null,
      } as AdminUser;
    }),
  };
}

/** PATCH /blockUser/:id — the service reads `body.isBlocked` (`blocked` sent as alias). */
export async function setUserBlocked(id: string, blocked: boolean): Promise<string> {
  const json = await authedSend(withId(url("NEXT_PUBLIC_BLOCK_USER_API_URL", "/blockUser"), id), "PATCH", {
    isBlocked: blocked,
    blocked,
  });
  return apiMessage(json);
}

/* -------------------------- seller applications -------------------------- */

export type AdminApplication = SellerApplication & { userEmail: string | null };

function normalizeApplication(raw: unknown): AdminApplication | null {
  const r = obj(raw);
  const id = str(r._id ?? r.id);
  if (!id) return null;
  const status = str(r.status) || "pending";
  return {
    id,
    userId: str(r.userId),
    userName: str(r.userName) || null,
    userEmail: str(r.userEmail) || null,
    businessName: str(r.businessName),
    businessDescription: str(r.businessDescription),
    status: (status === "approved" || status === "rejected" ? status : "pending") as SellerApplication["status"],
    reviewMessage: str(r.reviewMessage) || null,
    createdAt: str(r.createdAt) || null,
    reviewedAt: str(r.reviewedAt) || null,
  };
}

/** GET /getSellerApplications (admin) — list rows never include the ID document. */
export async function fetchAdminApplications(query: Query = {}, signal?: AbortSignal): Promise<PageResult<AdminApplication>> {
  const e = envelope(await authedGet("NEXT_PUBLIC_GET_SELLER_APPLICATIONS_API_URL", "/getSellerApplications", query, signal));
  return {
    ...e,
    items: e.items.map(normalizeApplication).filter((x): x is AdminApplication => x !== null),
  };
}

export type ApplicationDetail = AdminApplication & { nidOrDocument: string | null };

/** GET /getSellerApplication/:id — the only endpoint that returns the document. */
export async function fetchApplicationDetail(id: string): Promise<ApplicationDetail> {
  const json = await authedRequest(withId(url("NEXT_PUBLIC_GET_SELLER_APPLICATION_API_URL", "/getSellerApplication"), id));
  const data = obj(obj(json).data);
  const detail = normalizeApplication(data);
  if (!detail) throw notFound("Application");
  return { ...detail, nidOrDocument: str(data.nidOrDocument) || null };
}

/**
 * PATCH /reviewSellerApplication/:id — the service reads `body.decision`
 * (`status` sent as alias). Approval flips the applicant to the seller role.
 */
export async function decideApplication(id: string, decision: "approved" | "rejected", note?: string): Promise<string> {
  const json = await authedSend(withId(url("NEXT_PUBLIC_REVIEW_SELLER_APPLICATION_API_URL", "/reviewSellerApplication"), id), "PATCH", {
    decision,
    status: decision,
    ...(note ? { message: note } : {}),
  });
  return apiMessage(json);
}

/* ------------------------------ categories ------------------------------ */

export type AdminCategory = {
  id: string;
  name: string;
  description: string;
  image: string | null;
  isActive: boolean;
  createdAt: string | null;
};

/** GET /getAllCategories (admin) — includes inactive categories. */
export async function fetchAdminCategories(signal?: AbortSignal): Promise<AdminCategory[]> {
  const json = await authedGet("NEXT_PUBLIC_GET_ALL_CATEGORIES_API_URL", "/getAllCategories", {}, signal);
  const data = Array.isArray(obj(json).data) ? (obj(json).data as unknown[]) : [];
  return data
    .map((raw) => {
      const r = obj(raw);
      const id = str(r._id ?? r.id);
      if (!id) return null;
      return {
        id,
        name: str(r.name),
        description: str(r.description),
        image: str(r.image) || null,
        isActive: r.isActive !== false,
        createdAt: str(r.createdAt) || null,
      } as AdminCategory;
    })
    .filter((x): x is AdminCategory => x !== null);
}

/** POST /addCategory — { name, description? } (server validates 2–80 chars). */
export async function createCategory(input: { name: string; description?: string }): Promise<string> {
  const json = await authedSend(url("NEXT_PUBLIC_ADD_CATEGORY_API_URL", "/addCategory"), "POST", {
    name: input.name,
    ...(input.description ? { description: input.description } : {}),
  });
  return apiMessage(json);
}

/** PATCH /updateCategory/:id — at least one of name/description/isActive. */
export async function updateCategory(
  id: string,
  input: { name?: string; description?: string; isActive?: boolean }
): Promise<string> {
  const json = await authedSend(withId(url("NEXT_PUBLIC_UPDATE_CATEGORY_API_URL", "/updateCategory"), id), "PATCH", input);
  return apiMessage(json);
}

/**
 * DELETE /deleteCategory/:id — the server refuses while listings reference
 * the category and returns that explanation as `{ message }` (surfaced as-is).
 */
export async function deleteCategory(id: string): Promise<string> {
  const json = await authedSend(withId(url("NEXT_PUBLIC_DELETE_CATEGORY_API_URL", "/deleteCategory"), id), "DELETE");
  return apiMessage(json);
}
