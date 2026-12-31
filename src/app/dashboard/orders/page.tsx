"use client";

/**
 * Buyer "My Orders": GET /getMyOrders (status + payment filters, pagination)
 * with per-order actions — cancel an unpaid order, confirm delivery once
 * shipped, review a delivered order, and inspect full details. Reviewed state
 * comes from GET /getMyReviews (best effort: a failure only hides the
 * already-reviewed check — the API's 409 still guards duplicates).
 */

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Eye, PackageCheck, ShoppingBag, Star, X } from "lucide-react";
import { toast } from "@heroui/react";
import { ApiError } from "@/lib/menu-api";
import {
  addReview,
  cancelOrder,
  fetchMyOrders,
  fetchMyReviews,
  formatDate,
  formatPrice,
  markDelivered,
  type Order,
  type PageResult,
  type ReviewType,
} from "@/lib/marketplace-api";
import DashboardPageHeader from "@/components/dashboard/DashboardPageHeader";
import DashboardTable from "@/components/dashboard/DashboardTable";
import DashboardPagination from "@/components/dashboard/DashboardPagination";
import StatusBadge from "@/components/dashboard/StatusBadge";
import ConfirmDialog from "@/components/dashboard/ConfirmDialog";
import EmptyState from "@/components/dashboard/EmptyState";
import ErrorState from "@/components/dashboard/ErrorState";
import LoadingState from "@/components/dashboard/LoadingState";
import OrderDetailsDialog from "@/components/dashboard/orders/OrderDetailsDialog";
import ReviewDialog from "@/components/dashboard/reviews/ReviewDialog";
import { RoleGuard } from "@/components/dashboard/dashboard-user";

const PAGE_SIZE = 10;

const STATUS_OPTIONS = [
  { value: "", label: "All statuses" },
  { value: "pending", label: "Pending" },
  { value: "confirmed", label: "Confirmed" },
  { value: "preparing", label: "Preparing" },
  { value: "shipped", label: "Shipped" },
  { value: "delivered", label: "Delivered" },
  { value: "cancelled", label: "Cancelled" },
  { value: "refunded", label: "Refunded" },
];

const PAYMENT_OPTIONS = [
  { value: "", label: "All payments" },
  { value: "unpaid", label: "Unpaid" },
  { value: "paid", label: "Paid" },
  { value: "failed", label: "Failed" },
  { value: "refunded", label: "Refunded" },
];

const selectClass =
  "h-10 rounded-xl border border-border bg-card px-3 text-sm font-semibold text-foreground outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/15";

const btnBase =
  "inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2";

function MyOrdersContent() {
  const [filters, setFilters] = useState<{ status: string; paymentStatus: string; page: number }>({
    status: "",
    paymentStatus: "",
    page: 1,
  });
  const [retry, setRetry] = useState(0);
  const [result, setResult] = useState<PageResult<Order> | null>(null);
  const [statusState, setStatusState] = useState<{ key: string; status: "error" | "ready" }>({ key: "", status: "ready" });
  const [errorMsg, setErrorMsg] = useState("");

  const requestKey = `${filters.status}|${filters.paymentStatus}|${filters.page}|${retry}`;
  const sectionStatus: "loading" | "error" | "ready" =
    statusState.key === requestKey ? statusState.status : "loading";

  useEffect(() => {
    const ac = new AbortController();
    fetchMyOrders(
      {
        status: filters.status || undefined,
        paymentStatus: filters.paymentStatus || undefined,
        page: filters.page,
        limit: PAGE_SIZE,
      },
      ac.signal
    )
      .then((r) => {
        if (ac.signal.aborted) return;
        setResult(r);
        setStatusState({ key: requestKey, status: "ready" });
      })
      .catch((e: unknown) => {
        if (ac.signal.aborted || (e as Error).name === "AbortError") return;
        setErrorMsg(e instanceof ApiError ? e.message : "Couldn't load your orders.");
        setStatusState({ key: requestKey, status: "error" });
      });
    return () => ac.abort();
  }, [requestKey, filters.status, filters.paymentStatus, filters.page]);

  const load = useCallback(() => setRetry((n) => n + 1), []);

  /* --------------------- already-reviewed detection --------------------- */

  // One key per (order, review type): a delivered order allows one product
  // review (listing page) and one seller review (seller page).
  const [reviewedKeys, setReviewedKeys] = useState<Set<string>>(new Set());

  useEffect(() => {
    const ac = new AbortController();
    fetchMyReviews(ac.signal)
      .then((reviews) => {
        if (ac.signal.aborted) return;
        setReviewedKeys(
          new Set(
            reviews
              .filter((r) => r.orderId)
              .map((r) => `${r.orderId}:${r.type}`)
          )
        );
      })
      .catch(() => {
        /* Best effort — the API's 409 still blocks duplicate reviews. */
      });
    return () => ac.abort();
  }, [retry]);

  /* ------------------------------ actions -------------------------------- */

  const [detailsId, setDetailsId] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Order | null>(null);
  const [reviewTarget, setReviewTarget] = useState<{ order: Order; type: ReviewType } | null>(null);
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function confirmCancel() {
    if (!cancelTarget || busy) return;
    setBusy(true);
    try {
      await cancelOrder(cancelTarget.id);
      toast.success("Order cancelled", { description: "This order will not be fulfilled." });
      setCancelTarget(null);
      load();
    } catch (e) {
      toast.danger("Couldn't cancel the order", {
        description: e instanceof ApiError ? e.message : "Please try again.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function markDeliveredOrder(order: Order) {
    if (busyId) return;
    setBusyId(order.id);
    try {
      const message = await markDelivered(order.id);
      toast.success("Delivery confirmed", { description: message });
      load();
    } catch (e) {
      toast.danger("Couldn't confirm delivery", {
        description: e instanceof ApiError ? e.message : "Please try again.",
      });
    } finally {
      setBusyId(null);
    }
  }

  async function submitReview(rating: number, comment: string) {
    if (!reviewTarget || reviewSubmitting) return;
    const { order, type } = reviewTarget;
    const orderId = order.id;
    const key = `${orderId}:${type}`;
    setReviewSubmitting(true);
    setReviewError(null);
    try {
      await addReview({ orderId, rating, comment, type });
      toast.success(type === "seller" ? "Seller review submitted" : "Product review submitted", {
        description: "Thanks for sharing your experience.",
      });
      setReviewedKeys((prev) => new Set(prev).add(key));
      setReviewTarget(null);
    } catch (e) {
      const message = e instanceof ApiError ? e.message : "Couldn't submit your review.";
      // "Already reviewed" → close the dialog and hide this button.
      if (e instanceof ApiError && e.status === 409 && /already reviewed/i.test(message)) {
        setReviewedKeys((prev) => new Set(prev).add(key));
        setReviewTarget(null);
        toast.info(message);
        return;
      }
      setReviewError(message);
      toast.danger("Couldn't submit your review", { description: message });
    } finally {
      setReviewSubmitting(false);
    }
  }

  /* ------------------------------- render -------------------------------- */

  const items = result?.items ?? [];
  const hasFilters = Boolean(filters.status || filters.paymentStatus);

  return (
    <>
      <DashboardPageHeader
        title="My Orders"
        description="Track deliveries, confirm receipt and review your purchases."
      />

      {/* Toolbar */}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <label className="relative">
          <span className="sr-only">Filter orders by status</span>
          <select
            value={filters.status}
            onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value, page: 1 }))}
            className={selectClass}
          >
            {STATUS_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        <label className="relative">
          <span className="sr-only">Filter orders by payment status</span>
          <select
            value={filters.paymentStatus}
            onChange={(e) => setFilters((f) => ({ ...f, paymentStatus: e.target.value, page: 1 }))}
            className={selectClass}
          >
            {PAYMENT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        {sectionStatus === "ready" && result ? (
          <p className="text-sm font-semibold text-muted-foreground" aria-live="polite">
            {result.total} order{result.total === 1 ? "" : "s"}
          </p>
        ) : null}
        {hasFilters ? (
          <button
            type="button"
            onClick={() => setFilters({ status: "", paymentStatus: "", page: 1 })}
            className="inline-flex h-9 items-center gap-1 rounded-lg border border-border bg-card px-3 text-xs font-bold text-muted-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <X className="size-3.5" aria-hidden="true" /> Clear filters
          </button>
        ) : null}
      </div>

      {sectionStatus === "loading" ? (
        <LoadingState label="Loading your orders…" />
      ) : sectionStatus === "error" ? (
        <ErrorState title="Couldn't load your orders" message={errorMsg} onRetry={load} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={ShoppingBag}
          title={hasFilters ? "No matching orders" : "No orders yet"}
          description={
            hasFilters
              ? "Try a different status or payment filter."
              : "When you buy something from the marketplace it will appear here."
          }
          action={
            hasFilters ? (
              <button
                type="button"
                onClick={() => setFilters({ status: "", paymentStatus: "", page: 1 })}
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-bold text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                Clear filters
              </button>
            ) : (
              <Link
                href="/marketplace"
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-bold text-white transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                Browse the marketplace
              </Link>
            )
          }
        />
      ) : (
        <>
          <DashboardTable headers={["Listing", "Amount", "Order status", "Payment status", "Placed", "Actions"]} minWidth={980}>
            {items.map((o) => {
              const canCancel = o.status === "pending" && o.paymentStatus === "unpaid";
              const canDeliver = o.status === "shipped";
              const canReviewProduct = o.status === "delivered" && !reviewedKeys.has(`${o.id}:product`);
              const canReviewSeller = o.status === "delivered" && !reviewedKeys.has(`${o.id}:seller`);
              return (
                <tr key={o.id} className="transition-colors hover:bg-muted/40">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      {o.listingImage ? (
                        // Plain <img>: seller image URLs are not on the next/image allowlist.
                        <img
                          src={o.listingImage}
                          alt=""
                          loading="lazy"
                          className="size-10 shrink-0 rounded-lg object-cover"
                        />
                      ) : (
                        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-pink-light text-primary">
                          <ShoppingBag className="size-5" aria-hidden="true" />
                        </span>
                      )}
                      {o.listingId ? (
                        <Link
                          href={`/listing/${o.listingId}`}
                          className="line-clamp-2 max-w-56 text-sm font-extrabold text-foreground transition-colors hover:text-primary"
                        >
                          {o.listingTitle}
                        </Link>
                      ) : (
                        <span className="line-clamp-2 max-w-56 text-sm font-extrabold text-foreground">
                          {o.listingTitle}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 font-bold text-foreground">{formatPrice(o.amount)}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={o.status} className="capitalize" />
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={o.paymentStatus} className="capitalize" />
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{formatDate(o.createdAt)}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setDetailsId(o.id)}
                        aria-label={`View details for ${o.listingTitle}`}
                        className={`${btnBase} border-border bg-card text-foreground hover:bg-muted focus-visible:outline-primary`}
                      >
                        <Eye className="size-3.5" aria-hidden="true" /> Details
                      </button>

                      {canCancel ? (
                        <button
                          type="button"
                          onClick={() => setCancelTarget(o)}
                          aria-label={`Cancel order for ${o.listingTitle}`}
                          className={`${btnBase} border-danger/40 bg-danger/5 text-danger hover:bg-danger/10 focus-visible:outline-danger`}
                        >
                          <X className="size-3.5" aria-hidden="true" /> Cancel
                        </button>
                      ) : null}

                      {canDeliver ? (
                        <button
                          type="button"
                          onClick={() => void markDeliveredOrder(o)}
                          disabled={busyId === o.id}
                          aria-busy={busyId === o.id || undefined}
                          aria-label={`Confirm delivery of ${o.listingTitle}`}
                          className={`${btnBase} border-success/40 bg-success/5 text-success hover:bg-success/10 focus-visible:outline-success disabled:cursor-not-allowed disabled:opacity-60`}
                        >
                          <PackageCheck className="size-3.5" aria-hidden="true" />
                          {busyId === o.id ? "Confirming…" : "Mark delivered"}
                        </button>
                      ) : null}

                      {canReviewProduct ? (
                        <button
                          type="button"
                          onClick={() => {
                            setReviewError(null);
                            setReviewTarget({ order: o, type: "product" });
                          }}
                          aria-label={`Review product ${o.listingTitle}`}
                          className={`${btnBase} border-secondary/40 bg-secondary/10 text-secondary hover:bg-secondary/20 focus-visible:outline-secondary`}
                        >
                          <Star className="size-3.5" aria-hidden="true" /> Review product
                        </button>
                      ) : null}

                      {canReviewSeller ? (
                        <button
                          type="button"
                          onClick={() => {
                            setReviewError(null);
                            setReviewTarget({ order: o, type: "seller" });
                          }}
                          aria-label={`Review the seller of ${o.listingTitle}`}
                          className={`${btnBase} border-primary/40 bg-primary/10 text-primary hover:bg-primary/20 focus-visible:outline-primary`}
                        >
                          <Star className="size-3.5" aria-hidden="true" /> Review seller
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              );
            })}
          </DashboardTable>

          <DashboardPagination
            page={result?.page ?? filters.page}
            totalPages={result?.totalPages ?? 1}
            total={result?.total ?? undefined}
            noun="orders"
            onPageChange={(p) => setFilters((f) => ({ ...f, page: p }))}
          />
        </>
      )}

      {/* Dialogs */}
      <OrderDetailsDialog orderId={detailsId} onOpenChange={(open) => !open && setDetailsId(null)} />

      <ConfirmDialog
        open={cancelTarget !== null}
        onOpenChange={(open) => !open && setCancelTarget(null)}
        title="Cancel this order?"
        message={`${cancelTarget?.listingTitle || "This order"} will not be delivered. Only unpaid orders can be cancelled — paid orders go through an admin refund instead.`}
        confirmLabel="Cancel order"
        destructive
        busy={busy}
        onConfirm={() => void confirmCancel()}
      />

      <ReviewDialog
        open={reviewTarget !== null}
        onOpenChange={(open) => {
          if (open) return;
          setReviewTarget(null);
          setReviewError(null);
        }}
        title={reviewTarget?.type === "seller" ? "Review the seller" : "Review the product"}
        description={
          reviewTarget?.type === "seller"
            ? `How was your experience with the seller of “${reviewTarget.order.listingTitle}”?`
            : `How was “${reviewTarget?.order.listingTitle ?? ""}”? Your review helps other buyers.`
        }
        submitting={reviewSubmitting}
        error={reviewError}
        onSubmit={(rating, comment) => void submitReview(rating, comment)}
      />
    </>
  );
}

export default function MyOrdersPage() {
  // Buyers see their orders; sellers see their purchases ("My Purchases").
  return (
    <RoleGuard allow={["user", "seller"]}>
      <MyOrdersContent />
    </RoleGuard>
  );
}
