/**
 * ALL backend assumptions for the Bechedaw marketplace live in this one file.
 *
 * Contract (bechedaw-server, verified against the source):
 * - Success: `{ message, data?, total?, page?, limit?, totalPages? }` — no
 *   `success` flag. Errors: `{ message }`.
 * - Routes are flat: one `NEXT_PUBLIC_*_API_URL` per endpoint in `.env`, each
 *   either an absolute URL or a path relative to NEXT_PUBLIC_API_BASE_URL.
 * - Detail URLs carry the id as a trailing segment (`/getListings/:id` style
 *   env values have no `:id` — we append it, same as the legacy menu-api).
 * - Roles/prices/ids/statuses are never trusted from the client: the server
 *   derives them from the verified JWT.
 */

import { ApiError, obj, request, resolve, str, authedRequest } from "./menu-api";

// ---------- shared helpers (kept local so menu-api stays untouched) ----------
const BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "";

/** Env value may be a full URL or a path relative to NEXT_PUBLIC_API_BASE_URL. */
export const url = (envVar: string, fallback: string) => {
  const raw = process.env[envVar] ?? fallback;
  return resolve(raw || `${BASE}/${fallback.replace(/^\//, "")}`);
};

/** Appends an id segment to a detail endpoint (env value has no `:id`). */
export const withId = (tpl: string, id: string) =>
  /:id|\{id\}/.test(tpl)
    ? tpl.replace(/:id|\{id\}/g, encodeURIComponent(id))
    : `${tpl.replace(/\/$/, "")}/${encodeURIComponent(id)}`;

/** Reads `data` from a `{ message, data }` envelope. */
const data = (json: unknown): Record<string, unknown> => obj(obj(json).data);
const list = (json: unknown): unknown[] => {
  const d = obj(json).data;
  return Array.isArray(d) ? d : [];
};

export const formatPrice = (n: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(n);

export const formatDate = (v: string | null | undefined) => {
  if (!v) return "—";
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
};

/**
 * The server stores `order.shippingAddress` as `{ recipient, phone, line1, city }`
 * (or a plain string for legacy docs). Flatten either shape to a display line.
 */
export const formatAddress = (raw: unknown): string => {
  if (typeof raw === "string") return raw.trim();
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return "";
  const a = raw as Record<string, unknown>;
  const part = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const where = [part(a.line1), part(a.line2), part(a.city), part(a.region), part(a.postalCode), part(a.country)]
    .filter(Boolean)
    .join(", ");
  const who = [part(a.recipient), part(a.phone)].filter(Boolean).join(" · ");
  return [who, where].filter(Boolean).join(" — ");
};

// ---------- types ----------
export type ListingStatus = "pending" | "approved" | "rejected" | "inactive" | "sold";
export type OrderStatus = "pending" | "confirmed" | "preparing" | "shipped" | "delivered" | "cancelled" | "refunded";
export type PaymentStatus = "unpaid" | "paid" | "failed" | "refunded";
export type Condition = "new" | "like-new" | "used" | "refurbished";

export type Category = { id: string; name: string; description: string | null; listingCount?: number; isActive?: boolean };

export type Listing = {
  id: string;
  title: string;
  description: string;
  price: number;
  condition: Condition;
  location: string;
  images: string[];
  image: string | null;
  categoryId: string | null;
  categoryName: string | null;
  sellerId: string | null;
  sellerName: string | null;
  /** Backend-computed: seller has an ACTIVE approved Premium subscription. */
  sellerPremium?: boolean;
  status: ListingStatus;
  isFeatured: boolean;
  views: number;
  rating: { average: number; count: number };
  createdAt: string | null;
  /** Only present on the details payload. */
  seller?: { name: string; image: string | null; businessName: string | null; memberSince: string | null; sellerStatus: string | null; isPremium?: boolean } | null;
};

export type ReviewType = "product" | "seller";

export type Review = {
  id: string;
  orderId?: string;
  listingId?: string;
  sellerId?: string;
  /** Product reviews show on the listing, seller reviews on the seller. */
  type: ReviewType;
  rating: number;
  comment: string;
  reviewerName: string | null;
  sellerName?: string | null;
  /** Seller's reply (seller-type reviews only) + when it was written. */
  reply?: string | null;
  repliedAt?: string | null;
  createdAt: string | null;
};

export type Order = {
  id: string;
  listingId: string | null;
  listingTitle: string;
  listingImage: string | null;
  amount: number;
  currency: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  /** Server stores an object; the normalizer flattens it to a display string. */
  shippingAddress: string;
  buyerName?: string | null;
  sellerName?: string | null;
  createdAt: string | null;
  updatedAt?: string | null;
  /** Details payload only — exactly what `GET /getOrderDetails/:id` returns. */
  listing?: { id: string; title: string; status: string } | null;
  payment?: {
    transactionId?: string | null;
    amount?: number;
    method?: string | null;
    status?: string;
    paidAt?: string | null;
    createdAt?: string | null;
  } | null;
};

export type Payment = {
  id: string;
  orderId: string;
  amount: number;
  currency: string;
  status: string;
  buyerName?: string | null;
  sellerName?: string | null;
  createdAt: string | null;
  paidAt?: string | null;
};

export type SellerApplication = {
  id: string;
  userId: string;
  userName?: string | null;
  businessName: string;
  businessDescription: string;
  status: "pending" | "approved" | "rejected";
  reviewMessage: string | null;
  createdAt: string | null;
  reviewedAt?: string | null;
};

export type PageResult<T> = { items: T[]; total: number | null; totalPages: number | null; page: number };

export type ChatReply = { reply: string; source: string; language?: string; contextUsed?: Record<string, unknown> };
export type ChatHistoryItem = { role: "user" | "assistant"; content: string };
export type AssistantStatus = {
  configured: boolean;
  engine: string;
  languages?: string[];
  suggestedQuestions?: { lang: string; text: string }[];
};

// ---------- generic list fetcher ----------
/**
 * `authed = true` routes through `authedRequest` so `Authorization: Bearer <jwt>`
 * is attached. The Express API reads ONLY that header (the Better Auth cookie
 * means nothing to it), so every gated endpoint must pass `authed: true` or it
 * answers 401. Public browse endpoints stay on plain `request`.
 */
async function fetchPage<T>(
  envVar: string,
  fallback: string,
  params: Record<string, string | number | undefined> = {},
  init?: RequestInit,
  authed = false
): Promise<PageResult<T>> {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== "") p.set(k, String(v));
  const base = url(envVar, fallback);
  const qs = p.toString();
  const full = qs ? `${base}${base.includes("?") ? "&" : "?"}${qs}` : base;
  const json = await (authed ? authedRequest : request)(full, init);
  const j = obj(json);
  const total = Number(j.total);
  const page = Number(j.page);
  const pages = Number(j.totalPages);
  return {
    items: list(json) as T[],
    total: Number.isFinite(total) ? total : null,
    page: Number.isFinite(page) ? page : 1,
    totalPages: Number.isFinite(pages) ? pages : null,
  };
}

async function fetchOne<T>(envVar: string, fallback: string, id: string, init?: RequestInit, authed = false): Promise<T> {
  const json = await (authed ? authedRequest : request)(withId(url(envVar, fallback), id), init);
  return data(json) as T;
}

async function post<T>(envVar: string, fallback: string, body: unknown, authed = true): Promise<T> {
  const call = authed ? authedRequest : request;
  const json = await call(url(envVar, fallback), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body ?? {}),
  });
  return (obj(json).data ?? obj(json)) as T;
}

async function patch<T>(envVar: string, fallback: string, id: string, body: unknown): Promise<T> {
  const json = await authedRequest(withId(url(envVar, fallback), id), {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body ?? {}),
  });
  return (obj(json).data ?? obj(json)) as T;
}

async function message(json: unknown): Promise<string> {
  return str(obj(json).message);
}

// ---------- normalising ----------
export function normalizeListing(raw: unknown): Listing | null {
  const r = obj(raw);
  const id = str(r._id ?? r.id);
  if (!id) return null;
  const images = Array.isArray(r.images) ? r.images.map((i) => str(i)).filter(Boolean) : [];
  const rating = obj(r.rating);
  const price = Number(r.price);
  return {
    id,
    title: str(r.title ?? r.name),
    description: str(r.description),
    price: Number.isFinite(price) ? price : 0,
    condition: (str(r.condition) || "used") as Condition,
    location: str(r.location),
    images,
    image: images[0] ?? null,
    categoryId: str(r.categoryId) || null,
    categoryName: str(r.categoryName) || null,
    sellerId: str(r.sellerId) || null,
    sellerName: str(r.sellerName) || null,
    sellerPremium: r.sellerPremium === true,
    status: (str(r.status) || "approved") as ListingStatus,
    isFeatured: r.isFeatured === true,
    views: Number(r.views) || 0,
    rating: { average: Number(rating.average) || 0, count: Number(rating.count) || 0 },
    createdAt: str(r.createdAt) || null,
    seller: r.seller && typeof r.seller === "object" ? (r.seller as Listing["seller"]) : undefined,
  };
}

export function normalizeReview(raw: unknown): Review | null {
  const r = obj(raw);
  const id = str(r._id ?? r.id);
  if (!id) return null;
  // Legacy reviews carry no `type` and were product reviews.
  const type: ReviewType = str(r.type) === "seller" ? "seller" : "product";
  return {
    id,
    orderId: str(r.orderId) || undefined,
    listingId: str(r.listingId) || undefined,
    sellerId: str(r.sellerId) || undefined,
    type,
    rating: Number(r.rating) || 0,
    comment: str(r.comment),
    reviewerName: str(r.reviewerName) || null,
    sellerName: str(r.sellerName) || undefined,
    reply: str(r.reply) || null,
    repliedAt: str(r.repliedAt) || null,
    createdAt: str(r.createdAt) || null,
  };
}

export function normalizeOrder(raw: unknown): Order | null {
  const r = obj(raw);
  const id = str(r._id ?? r.id);
  if (!id) return null;
  return {
    id,
    listingId: str(r.listingId) || null,
    listingTitle: str(r.listingTitle),
    listingImage: str(r.listingImage) || null,
    amount: Number(r.amount) || 0,
    currency: str(r.currency) || "USD",
    status: (str(r.status) || "pending") as OrderStatus,
    paymentStatus: (str(r.paymentStatus) || "unpaid") as PaymentStatus,
    shippingAddress: formatAddress(r.shippingAddress),
    buyerName: str(r.buyerName) || null,
    sellerName: str(r.sellerName) || null,
    createdAt: str(r.createdAt) || null,
    updatedAt: str(r.updatedAt) || null,
    listing: r.listing && typeof r.listing === "object" ? (r.listing as Order["listing"]) : undefined,
    payment: r.payment && typeof r.payment === "object" ? (r.payment as Order["payment"]) : undefined,
  };
}

// ---------- categories ----------
export async function fetchCategories(signal?: AbortSignal): Promise<Category[]> {
  const json = await request(url("NEXT_PUBLIC_GET_CATEGORIES_API_URL", "/getCategories"), { signal });
  const out: Category[] = [];
  for (const raw of list(json)) {
    const r = obj(raw);
    const id = str(r._id ?? r.id);
    if (!id) continue;
    out.push({
      id,
      name: str(r.name),
      description: str(r.description) || null,
      listingCount: Number(r.listingCount) || undefined,
      isActive: r.isActive !== false,
    });
  }
  return out;
}

// ---------- listings ----------
export type ListingQuery = {
  search?: string;
  category?: string;
  condition?: string;
  location?: string;
  minPrice?: number | "";
  maxPrice?: number | "";
  sort?: "newest" | "price_asc" | "price_desc" | "popular";
  page?: number;
  limit?: number;
};

export async function fetchListings(query: ListingQuery, signal?: AbortSignal): Promise<PageResult<Listing>> {
  const page = await fetchPage<unknown>("NEXT_PUBLIC_GET_LISTINGS_API_URL", "/getListings", query, { signal });
  return { ...page, items: page.items.map(normalizeListing).filter((x): x is Listing => x !== null) };
}

export async function fetchFeaturedListings(limit = 8, signal?: AbortSignal): Promise<Listing[]> {
  const page = await fetchPage<unknown>("NEXT_PUBLIC_GET_FEATURED_LISTINGS_API_URL", "/getFeaturedListings", { limit }, { signal });
  return page.items.map(normalizeListing).filter((x): x is Listing => x !== null);
}

export async function fetchListingDetails(id: string, signal?: AbortSignal): Promise<Listing> {
  const raw = await fetchOne<unknown>("NEXT_PUBLIC_GET_LISTING_DETAILS_API_URL", "/getListingDetails", id, { signal });
  const listing = normalizeListing(raw);
  if (!listing) throw new ApiError("This listing isn't available right now.", 404);
  // Details payload nests the seller block at the top level.
  const r = obj(raw);
  if (r.seller && typeof r.seller === "object") listing.seller = r.seller as Listing["seller"];
  return listing;
}

export type ListingInput = {
  title: string;
  description: string;
  price: number;
  categoryId: string;
  condition: Condition;
  location: string;
  images: string[];
};

export async function createListing(input: ListingInput): Promise<{ id?: string }> {
  return post("NEXT_PUBLIC_ADD_LISTING_API_URL", "/addListing", input);
}

export async function updateListing(id: string, input: Partial<ListingInput>): Promise<unknown> {
  return patch("NEXT_PUBLIC_UPDATE_LISTING_API_URL", "/updateListing", id, input);
}

export async function deleteListing(id: string): Promise<string> {
  const json = await authedRequest(withId(url("NEXT_PUBLIC_DELETE_LISTING_API_URL", "/deleteListing"), id), { method: "DELETE" });
  return message(json);
}

export async function fetchMyListings(query: Record<string, string | number | undefined> = {}, signal?: AbortSignal): Promise<PageResult<Listing>> {
  const page = await fetchPage<unknown>("NEXT_PUBLIC_GET_MY_LISTINGS_API_URL", "/getMyListings", query, { signal }, true);
  return { ...page, items: page.items.map(normalizeListing).filter((x): x is Listing => x !== null) };
}

export async function fetchAllListings(query: Record<string, string | number | undefined> = {}, signal?: AbortSignal): Promise<PageResult<Listing>> {
  const page = await fetchPage<unknown>("NEXT_PUBLIC_GET_ALL_LISTINGS_API_URL", "/getAllListings", query, { signal }, true);
  return { ...page, items: page.items.map(normalizeListing).filter((x): x is Listing => x !== null) };
}

/**
 * Admin moderation: `status` must be approved | rejected (+ optional message).
 * The API reads `body.decision` — `status` is the client-facing name, so it is
 * translated here (sending `{status}` directly would always 400).
 */
export async function reviewListing(id: string, body: { status: "approved" | "rejected"; message?: string }): Promise<string> {
  const json = await authedRequest(withId(url("NEXT_PUBLIC_REVIEW_LISTING_API_URL", "/reviewListing"), id), {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ decision: body.status, message: body.message }),
  });
  return message(json);
}

export async function updateListingStatus(id: string, body: { status?: ListingStatus; isFeatured?: boolean }): Promise<string> {
  const json = await authedRequest(withId(url("NEXT_PUBLIC_UPDATE_LISTING_STATUS_API_URL", "/updateListingStatus"), id), {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return message(json);
}

export async function adminDeleteListing(id: string): Promise<string> {
  const json = await authedRequest(withId(url("NEXT_PUBLIC_ADMIN_DELETE_LISTING_API_URL", "/adminDeleteListing"), id), { method: "DELETE" });
  return message(json);
}

// ---------- reviews ----------
export async function fetchListingReviews(id: string, signal?: AbortSignal): Promise<{ items: Review[]; average: number; count: number }> {
  const json = await request(withId(url("NEXT_PUBLIC_GET_LISTING_REVIEWS_API_URL", "/getListingReviews"), id), { signal });
  const j = obj(json);
  const nested = obj(j.data);
  const rating = obj(j.rating ?? nested.rating);
  return {
    items: list(json).map(normalizeReview).filter((x): x is Review => x !== null),
    average: Number(j.average ?? rating.average) || 0,
    count: Number(j.count ?? rating.count) || 0,
  };
}

export async function fetchSellerReviews(id: string, signal?: AbortSignal): Promise<{ items: Review[]; average: number; count: number }> {
  const json = await request(withId(url("NEXT_PUBLIC_GET_SELLER_REVIEWS_API_URL", "/getSellerReviews"), id), { signal });
  const j = obj(json);
  // Server replies `{ message, data, total, page, limit, totalPages, rating: { average, count, … } }`.
  const nested = obj(j.data);
  const rating = obj(j.rating ?? nested.rating);
  return {
    items: list(json).map(normalizeReview).filter((x): x is Review => x !== null),
    average: Number(j.average ?? rating.average) || 0,
    count: Number(j.count ?? rating.count) || 0,
  };
}

export async function addReview(input: { orderId: string; rating: number; comment: string; type?: ReviewType }): Promise<unknown> {
  return post("NEXT_PUBLIC_ADD_REVIEW_API_URL", "/addReview", { type: "product", ...input });
}

/** Seller reply to a seller-type review (empty reply clears it). */
export async function replyToReview(id: string, reply: string): Promise<string> {
  const json = await authedRequest(withId(url("NEXT_PUBLIC_REPLY_REVIEW_API_URL", "/replyReview"), id), {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ reply }),
  });
  return message(json);
}

export async function fetchMyReviews(signal?: AbortSignal): Promise<Review[]> {
  const page = await fetchPage<unknown>("NEXT_PUBLIC_GET_MY_REVIEWS_API_URL", "/getMyReviews", {}, { signal }, true);
  return page.items.map(normalizeReview).filter((x): x is Review => x !== null);
}

export async function fetchAllReviews(query: Record<string, string | number | undefined> = {}, signal?: AbortSignal): Promise<PageResult<Review>> {
  const page = await fetchPage<unknown>("NEXT_PUBLIC_GET_REVIEWS_API_URL", "/getReviews", query, { signal }, true);
  return { ...page, items: page.items.map(normalizeReview).filter((x): x is Review => x !== null) };
}

export async function updateReview(id: string, body: { rating?: number; comment?: string }): Promise<string> {
  const json = await authedRequest(withId(url("NEXT_PUBLIC_UPDATE_REVIEW_API_URL", "/updateReview"), id), {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return message(json);
}

export async function deleteReview(id: string): Promise<string> {
  const json = await authedRequest(withId(url("NEXT_PUBLIC_DELETE_REVIEW_API_URL", "/deleteReview"), id), { method: "DELETE" });
  return message(json);
}

export async function adminDeleteReview(id: string): Promise<string> {
  const json = await authedRequest(withId(url("NEXT_PUBLIC_ADMIN_DELETE_REVIEW_API_URL", "/adminDeleteReview"), id), { method: "DELETE" });
  return message(json);
}

// ---------- wishlist ----------
export async function toggleWishlist(listingId: string): Promise<{ wishlisted: boolean; count: number }> {
  return post("NEXT_PUBLIC_TOGGLE_WISHLIST_API_URL", "/toggleWishlist", { listingId });
}

export async function fetchWishlist(signal?: AbortSignal): Promise<Listing[]> {
  const json = await authedRequest(url("NEXT_PUBLIC_GET_WISHLIST_API_URL", "/getWishlist"), { signal });
  return list(json).map(normalizeListing).filter((x): x is Listing => x !== null);
}

// ---------- orders ----------
export async function fetchMyOrders(query: Record<string, string | number | undefined> = {}, signal?: AbortSignal): Promise<PageResult<Order>> {
  const page = await fetchPage<unknown>("NEXT_PUBLIC_MARKETPLACE_GET_MY_ORDERS_API_URL", "/getMyOrders", query, { signal }, true);
  return { ...page, items: page.items.map(normalizeOrder).filter((x): x is Order => x !== null) };
}

export async function fetchOrderDetails(id: string, signal?: AbortSignal): Promise<Order> {
  const raw = await fetchOne<unknown>("NEXT_PUBLIC_MARKETPLACE_GET_ORDER_DETAILS_API_URL", "/getOrderDetails", id, { signal }, true);
  const order = normalizeOrder(raw);
  if (!order) throw new ApiError("Order not found.", 404);
  return order;
}

export async function cancelOrder(id: string): Promise<string> {
  const json = await authedRequest(withId(url("NEXT_PUBLIC_CANCEL_MARKETPLACE_ORDER_API_URL", "/cancelOrder"), id), { method: "PATCH" });
  return message(json);
}

export async function markDelivered(id: string): Promise<string> {
  const json = await authedRequest(withId(url("NEXT_PUBLIC_MARK_DELIVERED_API_URL", "/markDelivered"), id), { method: "PATCH" });
  return message(json);
}

export async function fetchSellerOrders(query: Record<string, string | number | undefined> = {}, signal?: AbortSignal): Promise<PageResult<Order>> {
  const page = await fetchPage<unknown>("NEXT_PUBLIC_GET_SELLER_ORDERS_API_URL", "/getSellerOrders", query, { signal }, true);
  return { ...page, items: page.items.map(normalizeOrder).filter((x): x is Order => x !== null) };
}

export async function updateOrderStatus(id: string, status: OrderStatus): Promise<string> {
  const json = await authedRequest(withId(url("NEXT_PUBLIC_UPDATE_MARKETPLACE_ORDER_STATUS_API_URL", "/updateOrderStatus"), id), {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status }),
  });
  return message(json);
}

export async function fetchAllOrders(query: Record<string, string | number | undefined> = {}, signal?: AbortSignal): Promise<PageResult<Order>> {
  const page = await fetchPage<unknown>("NEXT_PUBLIC_GET_ALL_ORDERS_API_URL", "/getAllOrders", query, { signal }, true);
  return { ...page, items: page.items.map(normalizeOrder).filter((x): x is Order => x !== null) };
}

// ---------- payments ----------
export async function createCheckout(input: { listingId: string; shippingAddress: string }): Promise<{ orderId: string; sessionId: string; url: string }> {
  return post("NEXT_PUBLIC_CREATE_CHECKOUT_API_URL", "/createCheckout", input);
}

export async function verifyOrderPayment(
  sessionId: string,
  /** Server-minted JWT (Server Components only — see /checkout/success). When
   *  provided, the browser token flow is skipped entirely. */
  token?: string
): Promise<{ orderId: string; paymentStatus: string }> {
  if (token) {
    const json = await request(url("NEXT_PUBLIC_VERIFY_ORDER_PAYMENT_API_URL", "/verifyOrderPayment"), {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ sessionId }),
    });
    return (obj(json).data ?? obj(json)) as { orderId: string; paymentStatus: string };
  }
  return post("NEXT_PUBLIC_VERIFY_ORDER_PAYMENT_API_URL", "/verifyOrderPayment", { sessionId });
}

/**
 * Order details with an explicit server-minted JWT (Server Components).
 * Browser callers should keep using fetchOrderDetails (authedRequest).
 */
export async function fetchOrderDetailsWithToken(id: string, token: string): Promise<Order> {
  const json = await request(withId(url("NEXT_PUBLIC_MARKETPLACE_GET_ORDER_DETAILS_API_URL", "/getOrderDetails"), id), {
    headers: { Authorization: `Bearer ${token}` },
  });
  const order = normalizeOrder(data(json));
  if (!order) throw new ApiError("Order not found.", 404);
  return order;
}

export async function fetchMyPayments(query: Record<string, string | number | undefined> = {}, signal?: AbortSignal): Promise<PageResult<Payment>> {
  return fetchPage<Payment>("NEXT_PUBLIC_GET_MY_PAYMENTS_API_URL", "/getMyPayments", query, { signal }, true);
}

export async function fetchPayments(query: Record<string, string | number | undefined> = {}, signal?: AbortSignal): Promise<PageResult<Payment>> {
  return fetchPage<Payment>("NEXT_PUBLIC_GET_PAYMENTS_API_URL", "/getPayments", query, { signal }, true);
}

export async function refundOrderPayment(orderId: string): Promise<string> {
  const json = await authedRequest(withId(url("NEXT_PUBLIC_REFUND_ORDER_PAYMENT_API_URL", "/refundOrderPayment"), orderId), { method: "POST" });
  return message(json);
}

// ---------- seller applications ----------
export type ApplicationInput = { businessName: string; businessDescription: string; nidOrDocument: string };

export async function applySeller(input: ApplicationInput): Promise<unknown> {
  return post("NEXT_PUBLIC_APPLY_SELLER_API_URL", "/applySeller", input);
}

export type MyApplication = {
  application: SellerApplication | null;
  sellerStatus: string | null;
  businessName: string | null;
  businessDescription: string | null;
};

export async function fetchMyApplication(signal?: AbortSignal): Promise<MyApplication> {
  const json = await authedRequest(url("NEXT_PUBLIC_GET_MY_APPLICATION_API_URL", "/getMyApplication"), { signal });
  const j = obj(json);
  const app = j.data && typeof j.data === "object" ? (j.data as SellerApplication) : null;
  return {
    application: app && str(app.id ?? (app as { _id?: string })._id) ? { ...app, id: str(app.id ?? (app as { _id?: string })._id) } : null,
    sellerStatus: str(j.sellerStatus) || null,
    businessName: str(j.businessName) || null,
    businessDescription: str(j.businessDescription) || null,
  };
}

export async function fetchSellerApplications(query: Record<string, string | number | undefined> = {}, signal?: AbortSignal): Promise<PageResult<SellerApplication>> {
  return fetchPage<SellerApplication>("NEXT_PUBLIC_GET_SELLER_APPLICATIONS_API_URL", "/getSellerApplications", query, { signal }, true);
}

/** Server reads `body.decision`; `status` is translated here (see reviewListing). */
export async function reviewSellerApplication(id: string, body: { status: "approved" | "rejected"; message?: string }): Promise<string> {
  const json = await authedRequest(withId(url("NEXT_PUBLIC_REVIEW_SELLER_APPLICATION_API_URL", "/reviewSellerApplication"), id), {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ decision: body.status, message: body.message }),
  });
  return message(json);
}

// ---------- dashboards ----------
export type FreeSlots = { used: number; limit: number; remaining: number | null; premium: boolean };
export type SellerStats = {
  totalListings: number; activeListings: number; pendingListings: number; soldListings: number;
  totalOrders: number; pendingOrders: number; confirmedOrders: number; preparingOrders?: number; shippedOrders: number;
  deliveredOrders: number; revenue: number; paidCount: number; subscriptionPlan: string;
  freeSlots?: FreeSlots;
};
export type BuyerStats = {
  totalOrders: number; pendingOrders: number; confirmedOrders: number; preparingOrders?: number; shippedOrders: number;
  deliveredOrders: number; cancelledOrders: number; refundedOrders: number; totalSpent: number; reviewsWritten: number;
};
export type AdminStats = {
  totalUsers: number; totalSellers: number; totalBuyers: number; totalAdmins: number;
  totalListings: number; pendingListings?: number; totalOrders: number; paidOrders: number;
  grossRevenue: number; refundedRevenue: number; [k: string]: unknown;
};

export async function fetchSellerStats(signal?: AbortSignal): Promise<SellerStats> {
  const json = await authedRequest(url("NEXT_PUBLIC_SELLER_DASHBOARD_STATS_API_URL", "/sellerDashboardStats"), { signal });
  return data(json) as SellerStats;
}

export async function fetchBuyerStats(signal?: AbortSignal): Promise<BuyerStats> {
  const json = await authedRequest(url("NEXT_PUBLIC_BUYER_DASHBOARD_STATS_API_URL", "/buyerDashboardStats"), { signal });
  return data(json) as BuyerStats;
}

export async function fetchAdminStats(signal?: AbortSignal): Promise<AdminStats> {
  const json = await authedRequest(url("NEXT_PUBLIC_ADMIN_DASHBOARD_STATS_API_URL", "/adminDashboardStats"), { signal });
  return data(json) as AdminStats;
}

export async function fetchMarketplaceAnalytics(days = 30, signal?: AbortSignal): Promise<Record<string, unknown>> {
  const json = await authedRequest(`${url("NEXT_PUBLIC_MARKETPLACE_ANALYTICS_API_URL", "/getMarketplaceAnalytics")}?days=${days}`, { signal });
  return data(json);
}

// ---------- analytics: seller + buyer (scoped to the JWT user) ----------
export type SellerAnalytics = {
  totalListings: number;
  statusCounts: Record<string, number>;
  activeListings: number; pendingListings: number; soldListings: number; rejectedListings: number; inactiveListings: number;
  totalSales: number; revenue: number;
  monthlyRevenue: { month: string; revenue: number }[];
  orderStatusCounts: Record<string, number>;
  topListings: { id: string; title: string; views: number; status: string; orders: number; revenue: number }[];
  freeSlots: FreeSlots;
};
export type BuyerAnalytics = {
  totalOrders: number;
  orderStatusCounts: Record<string, number>;
  totalSpent: number;
  wishlistCount: number;
  reviewsWritten: number;
  monthlySpending: { month: string; amount: number }[];
  recentPurchases: { listingTitle: string | null; amount: number; status: string; createdAt: string | null }[];
};

export async function fetchSellerAnalytics(signal?: AbortSignal): Promise<SellerAnalytics> {
  const json = await authedRequest(url("NEXT_PUBLIC_GET_SELLER_ANALYTICS_API_URL", "/getSellerAnalytics"), { signal });
  return data(json) as unknown as SellerAnalytics;
}

export async function fetchBuyerAnalytics(signal?: AbortSignal): Promise<BuyerAnalytics> {
  const json = await authedRequest(url("NEXT_PUBLIC_GET_BUYER_ANALYTICS_API_URL", "/getBuyerAnalytics"), { signal });
  return data(json) as unknown as BuyerAnalytics;
}

// ---------- page-view tracking (public; optional auth attaches the user) ----------
export async function trackPageView(input: { path: string; visitorId: string; listingId?: string | null }): Promise<{ recorded?: boolean }> {
  const json = await request(url("NEXT_PUBLIC_TRACK_PAGE_VIEW_API_URL", "/trackPageView"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
    keepalive: true,
  });
  return obj(json) as { recorded?: boolean };
}

// ---------- website feedback (the site itself, not order reviews) ----------
export type WebsiteFeedback = {
  id: string;
  rating: number;
  comment: string;
  context?: string | null;
  userName?: string | null;
  createdAt: string | null;
};
export type WebsiteFeedbackStats = {
  count: number;
  average: number;
  distribution: Record<"1" | "2" | "3" | "4" | "5", number>;
};

export async function submitWebsiteFeedback(input: { rating: number; comment?: string; context?: string }): Promise<string> {
  const json = await request(url("NEXT_PUBLIC_SUBMIT_WEBSITE_FEEDBACK_API_URL", "/submitWebsiteFeedback"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  return message(json) || "Thanks for your feedback!";
}

export async function fetchWebsiteFeedback(
  query: Record<string, string | number | undefined> = {},
  signal?: AbortSignal
): Promise<PageResult<WebsiteFeedback> & { stats: WebsiteFeedbackStats }> {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== "") p.set(k, String(v));
  const base = url("NEXT_PUBLIC_GET_WEBSITE_FEEDBACK_API_URL", "/getWebsiteFeedback");
  const qs = p.toString();
  const json = await authedRequest(qs ? `${base}${base.includes("?") ? "&" : "?"}${qs}` : base, { signal });
  const j = obj(json);
  // The server answers `{ message, data, total, page, limit, totalPages, stats }`.
  const s = obj(j.stats);
  const dist = obj(s.distribution);
  const total = Number(j.total);
  const items: WebsiteFeedback[] = (Array.isArray(j.data) ? j.data : []).map((raw) => {
    const r = obj(raw);
    return {
      id: str(r.id ?? r._id),
      rating: Number(r.rating) || 0,
      comment: str(r.comment),
      context: str(r.context) || null,
      userName: str(r.userName) || null,
      createdAt: str(r.createdAt) || null,
    };
  });
  return {
    items,
    total: Number.isFinite(total) ? total : items.length,
    totalPages: Number.isFinite(Number(j.totalPages)) ? Number(j.totalPages) : null,
    page: Number(j.page) || 1,
    stats: {
      count: Number(s.count) || items.length,
      average: Number(s.average) || 0,
      distribution: {
        "1": Number(dist["1"]) || 0, "2": Number(dist["2"]) || 0, "3": Number(dist["3"]) || 0,
        "4": Number(dist["4"]) || 0, "5": Number(dist["5"]) || 0,
      },
    },
  };
}

// ---------- admin: role management + audit log ----------
export type AuditLog = {
  id: string;
  action: string;
  actorEmail?: string | null;
  targetEmail?: string | null;
  targetId?: string | null;
  actorId?: string | null;
  previousRole?: string | null;
  newRole?: string | null;
  message?: string | null;
  createdAt: string | null;
};

export async function updateUserRole(id: string, role: "user" | "seller" | "admin"): Promise<string> {
  const json = await authedRequest(withId(url("NEXT_PUBLIC_UPDATE_USER_ROLE_API_URL", "/updateUserRole"), id), {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ role }),
  });
  return message(json);
}

export async function fetchAuditLogs(
  query: Record<string, string | number | undefined> = {},
  signal?: AbortSignal
): Promise<PageResult<AuditLog>> {
  return fetchPage<AuditLog>("NEXT_PUBLIC_GET_AUDIT_LOGS_API_URL", "/getAuditLogs", query, { signal }, true);
}

// ---------- password recovery (admin-reviewed, one-time code) ----------
export type PasswordResetRequest = {
  id: string;
  userId: string;
  email: string;
  name?: string | null;
  status: "pending" | "approved" | "rejected";
  reviewMessage?: string | null;
  reviewedAt?: string | null;
  createdAt: string | null;
  expired?: boolean;
  usedAt?: string | null;
};

export async function requestPasswordReset(email: string): Promise<string> {
  const json = await request(url("NEXT_PUBLIC_REQUEST_PASSWORD_RESET_API_URL", "/requestPasswordReset"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  });
  return message(json);
}

export async function fetchPasswordResetRequests(
  query: Record<string, string | number | undefined> = {},
  signal?: AbortSignal
): Promise<PageResult<PasswordResetRequest>> {
  return fetchPage<PasswordResetRequest>("NEXT_PUBLIC_GET_PASSWORD_RESET_REQUESTS_API_URL", "/getPasswordResetRequests", query, { signal }, true);
}

export async function reviewPasswordResetRequest(
  id: string,
  decision: "approved" | "rejected",
  message?: string
): Promise<{ message: string; resetToken?: string; tokenExpiresAt?: string }> {
  const json = await authedRequest(withId(url("NEXT_PUBLIC_REVIEW_PASSWORD_RESET_REQUEST_API_URL", "/reviewPasswordResetRequest"), id), {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ decision, message }),
  });
  return json as { message: string; resetToken?: string; tokenExpiresAt?: string };
}

export async function resetPassword(input: { token: string; newPassword: string; confirmPassword?: string }): Promise<string> {
  const json = await request(url("NEXT_PUBLIC_RESET_PASSWORD_API_URL", "/resetPassword"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  return message(json);
}

// ---------- users (admin) ----------
export type AdminUser = {
  id: string; name: string; email: string; role: string; sellerStatus?: string | null;
  sellerSuspended?: boolean; isBlocked?: boolean; isBanned?: boolean; createdAt?: string | null;
  /** Backend-computed active-premium flag (approved + active + unexpired). */
  isPremium?: boolean;
  subscriptionPlan?: string | null;
  subscriptionStatus?: string | null;
  subscriptionExpiresAt?: string | null;
};

export async function fetchUsers(query: Record<string, string | number | undefined> = {}, signal?: AbortSignal): Promise<PageResult<AdminUser>> {
  const page = await fetchPage<unknown>("NEXT_PUBLIC_GET_USERS_API_URL", "/getUsers", query, { signal }, true);
  return {
    ...page,
    items: page.items.map((raw) => {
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

export async function blockUser(id: string, blocked: boolean): Promise<string> {
  const json = await authedRequest(withId(url("NEXT_PUBLIC_BLOCK_USER_API_URL", "/blockUser"), id), {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ blocked }),
  });
  return message(json);
}

export async function promoteToSeller(id: string): Promise<string> {
  const json = await authedRequest(withId(url("NEXT_PUBLIC_PROMOTE_TO_SELLER_API_URL", "/promoteToSeller"), id), { method: "PATCH" });
  return message(json);
}

export async function suspendSeller(id: string, suspended: boolean, reason?: string): Promise<string> {
  const json = await authedRequest(withId(url("NEXT_PUBLIC_SUSPEND_SELLER_API_URL", "/suspendSeller"), id), {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ suspended, reason }),
  });
  return message(json);
}

// ---------- profile ----------
export type Profile = {
  id: string; name: string; email: string; image: string | null; phone: string | null;
  address: string | null; role: string; sellerStatus?: string | null; businessName?: string | null;
  businessDescription?: string | null; createdAt?: string | null;
};

export async function fetchProfile(signal?: AbortSignal): Promise<Profile> {
  const json = await authedRequest(url("NEXT_PUBLIC_GET_PROFILE_API_URL", "/getProfile"), { signal });
  const r = data(json);
  return { ...(r as Profile), id: str(r._id ?? r.id) || str(r.id) };
}

export async function updateProfile(input: Partial<Pick<Profile, "name" | "image" | "phone" | "address" | "businessName" | "businessDescription">>): Promise<unknown> {
  const json = await authedRequest(url("NEXT_PUBLIC_UPDATE_PROFILE_API_URL", "/updateProfile"), {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input ?? {}),
  });
  return obj(json).data ?? obj(json);
}

// ---------- assistant ----------
export async function fetchAssistantStatus(signal?: AbortSignal): Promise<AssistantStatus> {
  const json = await request(url("NEXT_PUBLIC_ASSISTANT_STATUS_API_URL", "/assistantStatus"), { signal });
  return data(json) as unknown as AssistantStatus;
}

export async function sendChat(message: string, history: ChatHistoryItem[] = [], signal?: AbortSignal): Promise<ChatReply> {
  const json = await request(url("NEXT_PUBLIC_CHAT_API_URL", "/chat"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message, history: history.slice(-10) }),
    signal,
  });
  return obj(json).data as ChatReply;
}
