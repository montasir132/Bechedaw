"use client";

/**
 * Admin "All Orders": GET /getAllOrders (status + paymentStatus filters,
 * search, pagination) across the whole marketplace, a details dialog backed
 * by GET /getOrderDetails/:id, and the admin refund action
 * (POST /refundOrderPayment/:id — verified against Stripe, then the item is
 * relisted and the order marked refunded).
 */

import { useCallback, useEffect, useState } from "react";
import { Eye, RotateCcw, Search, ShoppingBag } from "lucide-react";
import { toast } from "@heroui/react";
import { ApiError } from "@/lib/menu-api";
import { formatDate, formatPrice, refundOrderPayment, type Order, type OrderStatus, type PaymentStatus } from "@/lib/marketplace-api";
import { fetchAdminOrderDetails, fetchAdminOrders } from "@/components/dashboard/admin/admin-api";
import DashboardPageHeader from "@/components/dashboard/DashboardPageHeader";
import DashboardTable from "@/components/dashboard/DashboardTable";
import DashboardPagination from "@/components/dashboard/DashboardPagination";
import StatusBadge from "@/components/dashboard/StatusBadge";
import ConfirmDialog from "@/components/dashboard/ConfirmDialog";
import EmptyState from "@/components/dashboard/EmptyState";
import ErrorState from "@/components/dashboard/ErrorState";
import LoadingState from "@/components/dashboard/LoadingState";
import { RoleGuard, useDashboardSearch } from "@/components/dashboard/dashboard-user";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const PAGE_SIZE = 10;

const ORDER_STATUS_OPTIONS: { value: "" | OrderStatus; label: string }[] = [
  { value: "", label: "All order statuses" },
  { value: "pending", label: "Pending" },
  { value: "confirmed", label: "Confirmed" },
  { value: "shipped", label: "Shipped" },
  { value: "delivered", label: "Delivered" },
  { value: "cancelled", label: "Cancelled" },
  { value: "refunded", label: "Refunded" },
];

const PAYMENT_STATUS_OPTIONS: { value: "" | PaymentStatus; label: string }[] = [
  { value: "", label: "All payment statuses" },
  { value: "unpaid", label: "Unpaid" },
  { value: "paid", label: "Paid" },
  { value: "failed", label: "Failed" },
  { value: "refunded", label: "Refunded" },
];

const selectClass =
  "h-10 rounded-xl border border-border bg-card px-3 text-sm font-semibold text-foreground outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/15";

/** Details payload's payment block carries extra raw fields. */
type DetailPayment = NonNullable<Order["payment"]>;

function AllOrdersContent() {
  const search = useDashboardSearch("Search orders…");

  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [filters, setFilters] = useState<{ status: "" | OrderStatus; paymentStatus: "" | PaymentStatus; page: number }>({
    status: "",
    paymentStatus: "",
    page: 1,
  });
  const [retry, setRetry] = useState(0);

  // Debounce the navbar search, resetting to page 1 (async callback only).
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      setFilters((f) => ({ ...f, page: 1 }));
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const [items, setItems] = useState<Order[]>([]);
  const [meta, setMeta] = useState<{ total: number | null; totalPages: number | null }>({ total: null, totalPages: null });
  const [statusState, setStatusState] = useState<{ key: string; status: "error" | "ready" }>({ key: "", status: "ready" });
  const [errorMsg, setErrorMsg] = useState("");

  const requestKey = `${debouncedSearch}|${filters.status}|${filters.paymentStatus}|${filters.page}|${retry}`;
  const sectionStatus: "loading" | "error" | "ready" =
    statusState.key === requestKey ? statusState.status : "loading";

  useEffect(() => {
    const ac = new AbortController();
    fetchAdminOrders(
      {
        status: filters.status || undefined,
        paymentStatus: filters.paymentStatus || undefined,
        search: debouncedSearch || undefined,
        page: filters.page,
        limit: PAGE_SIZE,
      },
      ac.signal
    )
      .then((r) => {
        if (ac.signal.aborted) return;
        setItems(r.items);
        setMeta({ total: r.total, totalPages: r.totalPages });
        setStatusState({ key: requestKey, status: "ready" });
      })
      .catch((e: unknown) => {
        if (ac.signal.aborted || (e as Error).name === "AbortError") return;
        setErrorMsg(e instanceof ApiError ? e.message : "Couldn't load orders.");
        setStatusState({ key: requestKey, status: "error" });
      });
    return () => ac.abort();
  }, [requestKey, debouncedSearch, filters.status, filters.paymentStatus, filters.page]);

  const load = useCallback(() => setRetry((n) => n + 1), []);

  /* ------------------------------ actions ------------------------------- */

  const [busy, setBusy] = useState(false);
  const [refundTarget, setRefundTarget] = useState<Order | null>(null);
  const [details, setDetails] = useState<{ order: Order; loading: boolean; error: string | null } | null>(null);

  async function confirmRefund() {
    if (!refundTarget || busy) return;
    setBusy(true);
    try {
      const message = await refundOrderPayment(refundTarget.id);
      toast.success("Payment refunded", { description: message });
      setRefundTarget(null);
    } catch (e) {
      toast.danger("Couldn't refund the payment", {
        description: e instanceof ApiError ? e.message : "Please try again.",
      });
    } finally {
      setBusy(false);
      load();
    }
  }

  async function openDetails(order: Order) {
    setDetails({ order, loading: true, error: null });
    try {
      const full = await fetchAdminOrderDetails(order.id);
      setDetails({ order: full, loading: false, error: null });
    } catch (e) {
      setDetails({
        order,
        loading: false,
        error: e instanceof ApiError ? e.message : "Couldn't load order details.",
      });
    }
  }

  const hasFilters = Boolean(debouncedSearch || filters.status || filters.paymentStatus);
  const totalPages = meta.totalPages ?? 1;
  const payment = details ? (details.order.payment as DetailPayment | null | undefined) : null;

  return (
    <>
      <DashboardPageHeader
        title="All Orders"
        description="Every marketplace order with buyer, seller, fulfilment and payment state. Refunds are verified in Stripe and relist the item."
      />

      {/* Toolbar */}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2">
          <span className="text-sm font-semibold text-muted-foreground">Status</span>
          <select
            value={filters.status}
            onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value as "" | OrderStatus, page: 1 }))}
            aria-label="Filter orders by status"
            className={selectClass}
          >
            {ORDER_STATUS_OPTIONS.map((o) => (
              <option key={o.value || "all"} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2">
          <span className="text-sm font-semibold text-muted-foreground">Payment</span>
          <select
            value={filters.paymentStatus}
            onChange={(e) => setFilters((f) => ({ ...f, paymentStatus: e.target.value as "" | PaymentStatus, page: 1 }))}
            aria-label="Filter orders by payment status"
            className={selectClass}
          >
            {PAYMENT_STATUS_OPTIONS.map((o) => (
              <option key={o.value || "all"} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        {sectionStatus === "ready" && meta.total !== null && (
          <p className="text-sm font-semibold text-muted-foreground" aria-live="polite">
            {meta.total} order{meta.total === 1 ? "" : "s"}
          </p>
        )}
        {hasFilters && sectionStatus === "ready" && items.length === 0 && (
          <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground">
            <Search className="size-4" aria-hidden="true" /> No matches
          </p>
        )}
      </div>

      {sectionStatus === "loading" ? (
        <LoadingState label="Loading orders…" />
      ) : sectionStatus === "error" ? (
        <ErrorState title="Couldn't load orders" message={errorMsg} onRetry={load} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={hasFilters ? Search : ShoppingBag}
          title={hasFilters ? "No matching orders" : "No orders yet"}
          description={hasFilters ? "Try different filters or search terms." : "Marketplace orders will appear here."}
        />
      ) : (
        <>
          <DashboardTable
            headers={["Order", "Buyer", "Seller", "Amount", "Status", "Payment", "Date", "Actions"]}
            minWidth={1040}
          >
            {items.map((row) => (
              <tr key={row.id} className="transition-colors hover:bg-muted/40">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    {row.listingImage ? (
                      // Plain <img>: remote listing images are not on the next/image allowlist.
                      <img src={row.listingImage} alt="" className="size-10 shrink-0 rounded-lg object-cover" />
                    ) : (
                      <span className="inline-flex size-10 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
                        <ShoppingBag className="size-4" aria-hidden="true" />
                      </span>
                    )}
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-extrabold text-foreground">{row.listingTitle || "—"}</span>
                      <span className="block truncate font-mono text-xs text-muted-foreground">#{row.id.slice(-8)}</span>
                    </span>
                  </div>
                </td>
                <td className="px-4 py-3 text-sm font-semibold text-muted-foreground">{row.buyerName ?? "—"}</td>
                <td className="px-4 py-3 text-sm font-semibold text-muted-foreground">{row.sellerName ?? "—"}</td>
                <td className="px-4 py-3 text-sm font-extrabold text-foreground">
                  {formatPrice(row.amount)}
                  <span className="ml-1 text-xs font-semibold uppercase text-muted-foreground">{row.currency}</span>
                </td>
                <td className="px-4 py-3">
                  <StatusBadge status={row.status} className="capitalize" />
                </td>
                <td className="px-4 py-3">
                  <StatusBadge status={row.paymentStatus} className="capitalize" />
                </td>
                <td className="px-4 py-3 text-sm text-muted-foreground">{formatDate(row.createdAt)}</td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void openDetails(row)}
                      disabled={busy}
                      aria-label={`View details for order ${row.id.slice(-8)}`}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-bold text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50"
                    >
                      <Eye className="size-3.5" aria-hidden="true" /> Details
                    </button>
                    {row.paymentStatus === "paid" && (
                      <button
                        type="button"
                        onClick={() => setRefundTarget(row)}
                        disabled={busy}
                        aria-label={`Refund order ${row.id.slice(-8)}`}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#EAB308]/50 bg-[#EAB308]/10 px-3 text-xs font-bold text-[#A16207] transition-colors hover:bg-[#EAB308]/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A16207] disabled:opacity-50"
                      >
                        <RotateCcw className="size-3.5" aria-hidden="true" /> Refund
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </DashboardTable>

          <DashboardPagination
            page={filters.page}
            totalPages={totalPages}
            total={meta.total ?? undefined}
            noun="orders"
            disabled={busy}
            onPageChange={(p) => setFilters((f) => ({ ...f, page: p }))}
          />
        </>
      )}

      {/* --------------------------- confirm dialogs ------------------------- */}
      <ConfirmDialog
        open={refundTarget !== null}
        onOpenChange={(open) => !open && !busy && setRefundTarget(null)}
        title="Issue a full refund?"
        message={`${formatPrice(refundTarget?.amount ?? 0)} will be refunded to the buyer in Stripe. The order is marked refunded and the item is relisted for sale. This cannot be undone.`}
        confirmLabel="Refund"
        destructive
        busy={busy}
        onConfirm={() => void confirmRefund()}
      />

      {/* ----------------------------- details ------------------------------ */}
      <Dialog open={details !== null} onOpenChange={(open) => !open && setDetails(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Order details</DialogTitle>
            <DialogDescription>
              {details ? `${details.order.listingTitle || "Order"} · #${details.order.id.slice(-8)}` : ""}
            </DialogDescription>
          </DialogHeader>

          {details ? (
            details.loading ? (
              <div className="flex items-center justify-center py-8" role="status">
                <LoadingState label="Loading details…" className="min-h-24 border-0 p-4 shadow-none" />
              </div>
            ) : details.error ? (
              <ErrorState title="Couldn't load details" message={details.error} />
            ) : (
              <dl className="grid gap-3 sm:grid-cols-2">
                <Detail label="Listing" value={details.order.listingTitle || "—"} />
                <Detail label="Amount" value={`${formatPrice(details.order.amount)} ${details.order.currency}`} />
                <Detail label="Order Status" value={details.order.status} capitalize />
                <Detail label="Payment Status" value={details.order.paymentStatus} capitalize />
                <Detail label="Buyer" value={details.order.buyerName ?? "—"} />
                <Detail label="Seller" value={details.order.sellerName ?? "—"} />
                <div className="sm:col-span-2">
                  <Detail label="Shipping Address" value={details.order.shippingAddress || "—"} />
                </div>
                <Detail label="Created" value={formatDate(details.order.createdAt)} />
                <Detail label="Updated" value={formatDate(details.order.updatedAt)} />
                {payment ? (
                  <>
                    <Detail label="Payment Status" value={payment.status ?? "—"} capitalize />
                    <Detail label="Paid At" value={formatDate(payment.paidAt)} />
                    <div className="sm:col-span-2">
                      <Detail label="Stripe Charge" value={payment.transactionId ?? "—"} mono />
                    </div>
                  </>
                ) : (
                  <div className="sm:col-span-2">
                    <Detail label="Payment" value="No payment record yet" />
                  </div>
                )}
              </dl>
            )
          ) : null}

          <DialogFooter>
            <button
              type="button"
              onClick={() => setDetails(null)}
              className="inline-flex h-10 items-center rounded-xl border border-border bg-card px-4 text-sm font-bold text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Close
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function Detail({ label, value, mono = false, capitalize = false }: { label: string; value: string; mono?: boolean; capitalize?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-extrabold uppercase tracking-wider text-muted-foreground">{label}</dt>
      <dd
        className={`mt-1 break-words text-sm font-bold text-foreground ${mono ? "font-mono text-xs" : ""} ${capitalize ? "capitalize" : ""}`}
        title={value}
      >
        {value}
      </dd>
    </div>
  );
}

export default function AllOrdersPage() {
  return (
    <RoleGuard allow={["admin"]}>
      <AllOrdersContent />
    </RoleGuard>
  );
}
