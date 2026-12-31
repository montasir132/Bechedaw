"use client";

/**
 * Seller orders: GET /getSellerOrders (status + payment filters, pagination)
 * and fulfilment actions through PATCH /updateOrderStatus/:id — the server
 * enforces VALID_TRANSITIONS (pending → cancelled decline, confirmed →
 * preparing → shipped), so this page only offers the transitions that are
 * legal. Confirming delivery is the buyer's action, never the seller's.
 */

import { useCallback, useEffect, useState } from "react";
import { ClipboardList, Eye, Package, Search, Truck, XCircle } from "lucide-react";
import { toast } from "@heroui/react";
import { ApiError } from "@/lib/menu-api";
import {
  fetchSellerOrders,
  formatDate,
  formatPrice,
  updateOrderStatus,
  type Order,
  type OrderStatus,
  type PaymentStatus,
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
import { RoleGuard, useDashboardSearch } from "@/components/dashboard/dashboard-user";

const PAGE_SIZE = 10;

const ORDER_STATUS_OPTIONS: { value: "" | OrderStatus; label: string }[] = [
  { value: "", label: "All order statuses" },
  { value: "pending", label: "Pending" },
  { value: "confirmed", label: "Confirmed" },
  { value: "preparing", label: "Preparing" },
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

type PendingAction = { order: Order; next: Exclude<OrderStatus, "pending">; label: string; message: string } | null;

function SellerOrdersContent() {
  const search = useDashboardSearch("Search your orders…");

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
    fetchSellerOrders(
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
        setItems(r.items);
        setMeta({ total: r.total, totalPages: r.totalPages });
        setStatusState({ key: requestKey, status: "ready" });
      })
      .catch((e: unknown) => {
        if (ac.signal.aborted || (e as Error).name === "AbortError") return;
        setErrorMsg(e instanceof ApiError ? e.message : "Couldn't load your orders.");
        setStatusState({ key: requestKey, status: "error" });
      });
    return () => ac.abort();
  }, [requestKey, filters.status, filters.paymentStatus, filters.page, debouncedSearch]);

  const load = useCallback(() => setRetry((n) => n + 1), []);

  /* ------------------------------ actions ------------------------------- */

  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<PendingAction>(null);
  const [detailsId, setDetailsId] = useState<string | null>(null);

  async function confirmAction() {
    if (!pending || busy) return;
    setBusy(true);
    try {
      const message = await updateOrderStatus(pending.order.id, pending.next);
      toast.success(pending.label, { description: message });
      setPending(null);
      load();
    } catch (e) {
      toast.danger(`Couldn't ${pending.label.toLowerCase()}`, {
        description: e instanceof ApiError ? e.message : "Please try again.",
      });
    } finally {
      setBusy(false);
    }
  }

  const hasFilters = Boolean(debouncedSearch || filters.status || filters.paymentStatus);

  return (
    <>
      <DashboardPageHeader
        title="Seller Orders"
        description="Orders for your listings. Start preparing paid orders, mark them shipped, and decline unpaid ones — only the buyer confirms delivery."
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
        <LoadingState label="Loading your orders…" />
      ) : sectionStatus === "error" ? (
        <ErrorState title="Couldn't load orders" message={errorMsg} onRetry={load} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={hasFilters ? Search : ClipboardList}
          title={hasFilters ? "No matching orders" : "No orders yet"}
          description={hasFilters ? "Try different filters." : "Orders for your listings will show up here once buyers check out."}
        />
      ) : (
        <>
          <DashboardTable headers={["Order", "Buyer", "Amount", "Status", "Payment", "Date", "Actions"]} minWidth={960}>
            {items.map((row) => (
              <tr key={row.id} className="transition-colors hover:bg-muted/40">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    {row.listingImage ? (
                      // Plain <img>: remote listing images are not on the next/image allowlist.
                      <img src={row.listingImage} alt="" className="size-10 shrink-0 rounded-lg object-cover" />
                    ) : (
                      <span className="inline-flex size-10 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
                        <ClipboardList className="size-4" aria-hidden="true" />
                      </span>
                    )}
                    <span className="min-w-0">
                      <span className="block max-w-[24ch] truncate text-sm font-extrabold text-foreground">
                        {row.listingTitle || "—"}
                      </span>
                      <span className="block font-mono text-xs text-muted-foreground">#{row.id.slice(-8)}</span>
                    </span>
                  </div>
                </td>
                <td className="px-4 py-3 text-sm font-semibold text-muted-foreground">{row.buyerName ?? "—"}</td>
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
                      onClick={() => setDetailsId(row.id)}
                      disabled={busy}
                      aria-label={`View details for order ${row.id.slice(-8)}`}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-bold text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50"
                    >
                      <Eye className="size-3.5" aria-hidden="true" /> Details
                    </button>
                    {row.status === "confirmed" && (
                      <button
                        type="button"
                        onClick={() =>
                          setPending({
                            order: row,
                            next: "preparing",
                            label: "Preparing order",
                            message: `Start preparing ${row.listingTitle || "this order"}? The buyer will see that you are getting it ready.`,
                          })
                        }
                        disabled={busy}
                        aria-label={`Start preparing order ${row.id.slice(-8)}`}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-secondary/40 bg-secondary/10 px-3 text-xs font-bold text-secondary transition-colors hover:bg-secondary/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary disabled:opacity-50"
                      >
                        <Package className="size-3.5" aria-hidden="true" /> Start preparing
                      </button>
                    )}
                    {row.status === "preparing" && (
                      <button
                        type="button"
                        onClick={() =>
                          setPending({
                            order: row,
                            next: "shipped",
                            label: "Order shipped",
                            message: `${row.listingTitle || "This order"} will be marked as shipped. The buyer can then confirm delivery.`,
                          })
                        }
                        disabled={busy}
                        aria-label={`Ship order ${row.id.slice(-8)}`}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-success/40 bg-success/10 px-3 text-xs font-bold text-success transition-colors hover:bg-success/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-success disabled:opacity-50"
                      >
                        <Truck className="size-3.5" aria-hidden="true" /> Mark shipped
                      </button>
                    )}
                    {row.status === "pending" && row.paymentStatus === "unpaid" && (
                      <button
                        type="button"
                        onClick={() =>
                          setPending({
                            order: row,
                            next: "cancelled",
                            label: "Order declined",
                            message: `Decline ${row.listingTitle || "this order"}? The unpaid order is cancelled and the item stays available.`,
                          })
                        }
                        disabled={busy}
                        aria-label={`Decline order ${row.id.slice(-8)}`}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-danger/40 bg-danger/5 px-3 text-xs font-bold text-danger transition-colors hover:bg-danger/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger disabled:opacity-50"
                      >
                        <XCircle className="size-3.5" aria-hidden="true" /> Decline
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </DashboardTable>

          <DashboardPagination
            page={filters.page}
            totalPages={meta.totalPages ?? 1}
            total={meta.total ?? undefined}
            noun="orders"
            disabled={busy}
            onPageChange={(p) => setFilters((f) => ({ ...f, page: p }))}
          />
        </>
      )}

      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(open) => !open && !busy && setPending(null)}
        title={pending?.label ?? "Update this order?"}
        message={pending?.message ?? ""}
        confirmLabel={
          pending?.next === "shipped" ? "Mark shipped" : pending?.next === "preparing" ? "Start preparing" : "Decline order"
        }
        destructive={pending?.next === "cancelled"}
        busy={busy}
        onConfirm={() => void confirmAction()}
      />

      <OrderDetailsDialog orderId={detailsId} onOpenChange={(open) => !open && setDetailsId(null)} />
    </>
  );
}

export default function SellerOrdersPage() {
  return (
    <RoleGuard allow={["seller", "admin"]}>
      <SellerOrdersContent />
    </RoleGuard>
  );
}
