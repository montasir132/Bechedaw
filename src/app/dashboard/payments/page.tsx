"use client";

/**
 * Admin "Payments": marketplace order payments from GET /getPayments
 * (status filter + pagination) with the admin refund action
 * (POST /refundOrderPayment/:id — verified in Stripe, then the order is
 * marked refunded and the item relisted).
 *
 * NOTE: the legacy PizzaHub subscription-approval endpoints
 * (/getSubscriptionPayments, /approveSubscriptionPayment, …) are not exposed
 * through any `NEXT_PUBLIC_*` env var in this app, so this page covers
 * marketplace order payments only.
 */

import { useCallback, useEffect, useState } from "react";
import { CreditCard, RotateCcw, Search } from "lucide-react";
import { toast } from "@heroui/react";
import { ApiError } from "@/lib/menu-api";
import { formatDate, formatPrice, refundOrderPayment, type Payment, type PaymentStatus } from "@/lib/marketplace-api";
import { fetchAdminPayments } from "@/components/dashboard/admin/admin-api";
import DashboardPageHeader from "@/components/dashboard/DashboardPageHeader";
import DashboardTable from "@/components/dashboard/DashboardTable";
import DashboardPagination from "@/components/dashboard/DashboardPagination";
import StatusBadge from "@/components/dashboard/StatusBadge";
import ConfirmDialog from "@/components/dashboard/ConfirmDialog";
import EmptyState from "@/components/dashboard/EmptyState";
import ErrorState from "@/components/dashboard/ErrorState";
import LoadingState from "@/components/dashboard/LoadingState";
import { RoleGuard, useDashboardSearch } from "@/components/dashboard/dashboard-user";

const PAGE_SIZE = 10;

const STATUS_OPTIONS: { value: "" | PaymentStatus; label: string }[] = [
  { value: "", label: "All statuses" },
  { value: "unpaid", label: "Unpaid" },
  { value: "paid", label: "Paid" },
  { value: "failed", label: "Failed" },
  { value: "refunded", label: "Refunded" },
];

const selectClass =
  "h-10 rounded-xl border border-border bg-card px-3 text-sm font-semibold text-foreground outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/15";

function PaymentsContent() {
  const search = useDashboardSearch("Search payments…");

  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [filters, setFilters] = useState<{ status: "" | PaymentStatus; page: number }>({ status: "", page: 1 });
  const [retry, setRetry] = useState(0);

  // Debounce the navbar search, resetting to page 1 (async callback only).
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      setFilters((f) => ({ ...f, page: 1 }));
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const [all, setAll] = useState<Payment[]>([]);
  const [meta, setMeta] = useState<{ total: number | null; totalPages: number | null }>({ total: null, totalPages: null });
  const [statusState, setStatusState] = useState<{ key: string; status: "error" | "ready" }>({ key: "", status: "ready" });
  const [errorMsg, setErrorMsg] = useState("");

  const requestKey = `${filters.status}|${filters.page}|${retry}`;
  const sectionStatus: "loading" | "error" | "ready" =
    statusState.key === requestKey ? statusState.status : "loading";

  useEffect(() => {
    const ac = new AbortController();
    fetchAdminPayments({ status: filters.status || undefined, page: filters.page, limit: PAGE_SIZE }, ac.signal)
      .then((r) => {
        if (ac.signal.aborted) return;
        setAll(r.items);
        setMeta({ total: r.total, totalPages: r.totalPages });
        setStatusState({ key: requestKey, status: "ready" });
      })
      .catch((e: unknown) => {
        if (ac.signal.aborted || (e as Error).name === "AbortError") return;
        setErrorMsg(e instanceof ApiError ? e.message : "Couldn't load payments.");
        setStatusState({ key: requestKey, status: "error" });
      });
    return () => ac.abort();
  }, [requestKey, filters.status, filters.page]);

  const load = useCallback(() => setRetry((n) => n + 1), []);

  // Client-side search over the current page (API filters status/orderId only).
  const q = debouncedSearch.trim().toLowerCase();
  const items = q
    ? all.filter((p) =>
        [p.orderId, p.buyerName, p.sellerName, p.status].filter(Boolean).some((v) => String(v).toLowerCase().includes(q))
      )
    : all;

  /* ------------------------------ actions ------------------------------- */

  const [busy, setBusy] = useState(false);
  const [refundTarget, setRefundTarget] = useState<Payment | null>(null);

  async function confirmRefund() {
    if (!refundTarget || busy) return;
    setBusy(true);
    try {
      const message = await refundOrderPayment(refundTarget.orderId);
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

  const hasFilters = Boolean(q || filters.status);
  const totalPages = meta.totalPages ?? 1;

  return (
    <>
      <DashboardPageHeader
        title="Payments"
        description="Marketplace order payments across the platform. Refunds are verified in Stripe and relist the sold item."
      />

      {/* Toolbar */}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2">
          <span className="text-sm font-semibold text-muted-foreground">Status</span>
          <select
            value={filters.status}
            onChange={(e) => setFilters({ status: e.target.value as "" | PaymentStatus, page: 1 })}
            aria-label="Filter payments by status"
            className={selectClass}
          >
            {STATUS_OPTIONS.map((o) => (
              <option key={o.value || "all"} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        {sectionStatus === "ready" && meta.total !== null && (
          <p className="text-sm font-semibold text-muted-foreground" aria-live="polite">
            {meta.total} payment{meta.total === 1 ? "" : "s"}
          </p>
        )}
        {hasFilters && sectionStatus === "ready" && items.length === 0 && (
          <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground">
            <Search className="size-4" aria-hidden="true" /> No matches
          </p>
        )}
      </div>

      {sectionStatus === "loading" ? (
        <LoadingState label="Loading payments…" />
      ) : sectionStatus === "error" ? (
        <ErrorState title="Couldn't load payments" message={errorMsg} onRetry={load} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={hasFilters ? Search : CreditCard}
          title={hasFilters ? "No matching payments" : "No payments yet"}
          description={hasFilters ? "Try a different search term or status filter." : "Order payments will appear here once buyers check out."}
        />
      ) : (
        <>
          <DashboardTable
            headers={["Payment", "Buyer", "Seller", "Amount", "Status", "Created", "Paid", "Actions"]}
            minWidth={1020}
          >
            {items.map((row) => (
              <tr key={row.id} className="transition-colors hover:bg-muted/40">
                <td className="px-4 py-3">
                  <span className="block truncate font-mono text-xs font-bold text-foreground" title={row.orderId}>
                    #{row.orderId.slice(-8)}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">Payment</span>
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
                <td className="px-4 py-3 text-sm text-muted-foreground">{formatDate(row.createdAt)}</td>
                <td className="px-4 py-3 text-sm text-muted-foreground">{formatDate(row.paidAt)}</td>
                <td className="px-4 py-3">
                  {row.status === "paid" ? (
                    <button
                      type="button"
                      onClick={() => setRefundTarget(row)}
                      disabled={busy}
                      aria-label={`Refund payment for order ${row.orderId.slice(-8)}`}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#EAB308]/50 bg-[#EAB308]/10 px-3 text-xs font-bold text-[#A16207] transition-colors hover:bg-[#EAB308]/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A16207] disabled:opacity-50"
                    >
                      <RotateCcw className="size-3.5" aria-hidden="true" /> Refund
                    </button>
                  ) : (
                    <span className="text-xs font-semibold text-muted-foreground">—</span>
                  )}
                </td>
              </tr>
            ))}
          </DashboardTable>

          <DashboardPagination
            page={filters.page}
            totalPages={totalPages}
            total={meta.total ?? undefined}
            noun="payments"
            disabled={busy}
            onPageChange={(p) => setFilters((f) => ({ ...f, page: p }))}
          />
        </>
      )}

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
    </>
  );
}

export default function PaymentsPage() {
  return (
    <RoleGuard allow={["admin"]}>
      <PaymentsContent />
    </RoleGuard>
  );
}
