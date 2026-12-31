"use client";

/**
 * Admin "Subscriptions": Premium subscription approvals (completely separate
 * from marketplace order payments on /dashboard/payments).
 *
 * Payment through Stripe never activates Premium by itself — an admin must
 * approve the pending record, or reject it (which cancels/reactivates nothing
 * and revokes premium). Approved records can additionally be refunded.
 * Endpoints: GET /getSubscriptionPayments?approvalStatus=,
 * POST /approveSubscriptionPayment, /rejectSubscriptionPayment,
 * /refundSubscriptionPayment — all admin-gated server-side.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import { BadgeCheck, CheckCircle2, CreditCard, RotateCcw, XCircle } from "lucide-react";
import { toast } from "@heroui/react";
import { ApiError } from "@/lib/menu-api";
import {
  approveSubscriptionPayment,
  fetchSubscriptionPayments,
  refundSubscriptionPayment,
  rejectSubscriptionPayment,
  type ApprovalStatus,
  type SubscriptionPaymentRow,
} from "@/lib/dashboard-api";
import { formatDate, formatPrice } from "@/lib/marketplace-api";
import DashboardPageHeader from "@/components/dashboard/DashboardPageHeader";
import DashboardTable from "@/components/dashboard/DashboardTable";
import StatusBadge from "@/components/dashboard/StatusBadge";
import ConfirmDialog from "@/components/dashboard/ConfirmDialog";
import EmptyState from "@/components/dashboard/EmptyState";
import ErrorState from "@/components/dashboard/ErrorState";
import LoadingState from "@/components/dashboard/LoadingState";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { RoleGuard } from "@/components/dashboard/dashboard-user";

type Filter = "" | ApprovalStatus;

const FILTERS: { value: Filter; label: string }[] = [
  { value: "", label: "All" },
  { value: "pending", label: "Pending approval" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
];

const btn =
  "inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50";

type PendingAction =
  | { kind: "approve"; row: SubscriptionPaymentRow }
  | { kind: "reject"; row: SubscriptionPaymentRow }
  | { kind: "refund"; row: SubscriptionPaymentRow }
  | null;

function SubscriptionsContent() {
  const [filter, setFilter] = useState<Filter>("pending");
  const [retry, setRetry] = useState(0);
  const [rows, setRows] = useState<SubscriptionPaymentRow[] | null>(null);
  const [state, setState] = useState<{ key: string; status: "error" | "ready" }>({ key: "", status: "ready" });
  const [errorMsg, setErrorMsg] = useState("");

  const requestKey = `${filter}|${retry}`;
  const status: "loading" | "error" | "ready" = state.key === requestKey ? state.status : "loading";

  useEffect(() => {
    const ac = new AbortController();
    fetchSubscriptionPayments(filter)
      .then((list) => {
        if (ac.signal.aborted) return;
        setRows(list);
        setState({ key: requestKey, status: "ready" });
      })
      .catch((e: unknown) => {
        if (ac.signal.aborted || (e as Error).name === "AbortError") return;
        setErrorMsg(e instanceof ApiError ? e.message : "Couldn't load subscription payments.");
        setState({ key: requestKey, status: "error" });
      });
    return () => ac.abort();
  }, [requestKey, filter]);

  const load = useCallback(() => setRetry((n) => n + 1), []);

  // Counts come from the unfiltered list, fetched once per reload. Best effort.
  const [allRows, setAllRows] = useState<SubscriptionPaymentRow[] | null>(null);
  useEffect(() => {
    const ac = new AbortController();
    fetchSubscriptionPayments("")
      .then((list) => {
        if (!ac.signal.aborted) setAllRows(list);
      })
      .catch(() => {
        /* counts are a convenience only */
      });
    return () => ac.abort();
  }, [retry]);

  const counts = useMemo(() => {
    const c = { pending: 0, approved: 0, rejected: 0, total: allRows?.length ?? 0 };
    for (const r of allRows ?? []) c[r.approvalStatus] += 1;
    return c;
  }, [allRows]);

  /* ------------------------------ actions ------------------------------- */

  const [action, setAction] = useState<PendingAction>(null);
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState("");

  async function runAction() {
    if (!action || busy) return;
    setBusy(true);
    const title =
      action.kind === "approve" ? "Subscription approved" : action.kind === "reject" ? "Subscription rejected" : "Payment refunded";
    try {
      if (action.kind === "approve") await approveSubscriptionPayment(action.row.id);
      else if (action.kind === "reject") await rejectSubscriptionPayment(action.row.id, reason.trim() || undefined);
      else await refundSubscriptionPayment(action.row.id);
      toast.success(title);
      setAction(null);
      setReason("");
      load();
    } catch (e) {
      toast.danger(`Couldn't complete: ${title.toLowerCase()}`, {
        description: e instanceof ApiError ? e.message : "Please try again.",
      });
    } finally {
      setBusy(false);
    }
  }

  const items = rows ?? [];

  return (
    <>
      <DashboardPageHeader
        title="Subscriptions"
        description="Review Premium subscription payments. Payment through Stripe never activates Premium — an admin approves each subscription first. Order payments are separate (see Payments)."
      />

      {/* Summary */}
      <div className="mb-4 grid gap-3 sm:grid-cols-4">
        {(
          [
            { label: "Pending", value: counts.pending, cls: "text-[#A16207]" },
            { label: "Approved", value: counts.approved, cls: "text-success" },
            { label: "Rejected", value: counts.rejected, cls: "text-danger" },
            { label: "All records", value: counts.total, cls: "text-foreground" },
          ] as const
        ).map((s) => (
          <div key={s.label} className="rounded-2xl border border-border bg-card px-4 py-3">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-muted-foreground">{s.label}</p>
            <p className={`mt-1 text-2xl font-extrabold tabular-nums ${s.cls}`}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* Filter */}
      <div className="mb-4 flex flex-wrap items-center gap-2" role="group" aria-label="Filter subscription payments">
        {FILTERS.map((f) => (
          <button
            key={f.value || "all"}
            type="button"
            onClick={() => setFilter(f.value)}
            aria-pressed={filter === f.value}
            className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
              filter === f.value
                ? "border-primary bg-primary text-white"
                : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}
          >
            {f.label}
            {f.value === "pending" && counts.pending > 0 ? (
              <span className="rounded-full bg-[#EAB308]/20 px-1.5 text-[10px] font-extrabold text-[#A16207]">
                {counts.pending}
              </span>
            ) : null}
          </button>
        ))}
      </div>

      {status === "loading" ? (
        <LoadingState label="Loading subscription payments…" />
      ) : status === "error" ? (
        <ErrorState title="Couldn't load subscription payments" message={errorMsg} onRetry={load} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={CreditCard}
          title={filter === "pending" ? "No pending subscription payments" : "No subscription records"}
          description={
            filter === "pending"
              ? "When a seller pays for Premium through Stripe, their subscription appears here for approval."
              : "Subscription payments will appear here once sellers check out with Premium."
          }
          action={
            filter !== "" ? (
              <button
                type="button"
                onClick={() => setFilter("")}
                className="inline-flex h-10 items-center rounded-xl border border-border bg-card px-4 text-sm font-bold text-foreground transition-colors hover:bg-muted"
              >
                Show all records
              </button>
            ) : undefined
          }
        />
      ) : (
        <DashboardTable headers={["Applicant", "Plan", "Amount", "Payment", "Approval", "Requested", "Decision", "Actions"]} minWidth={1120}>
          {items.map((row) => {
            const refunded = Boolean(row.refundStatus && row.refundStatus !== "none") || Boolean(row.refundId);
            const canRefund = row.approvalStatus === "approved" && !refunded;
            return (
              <tr key={row.id} className="transition-colors hover:bg-muted/40">
                <td className="px-4 py-3">
                  <span className="block max-w-56 truncate text-sm font-extrabold text-foreground">
                    {row.vendorName || "Unknown seller"}
                  </span>
                  <span className="block max-w-56 truncate text-xs text-muted-foreground">{row.vendorEmail || row.vendorId || "—"}</span>
                </td>
                <td className="px-4 py-3">
                  <span className="inline-flex items-center gap-1.5 text-sm font-bold capitalize text-foreground">
                    <BadgeCheck className="size-4 text-secondary" aria-hidden="true" /> {row.subscriptionPlan}
                  </span>
                </td>
                <td className="px-4 py-3 text-sm font-extrabold text-foreground">
                  {row.amountTotal !== null ? `${formatPrice(row.amountTotal)} ${(row.currency ?? "usd").toUpperCase()}` : "—"}
                </td>
                <td className="px-4 py-3">
                  {row.paymentStatus ? <StatusBadge status={row.paymentStatus} className="capitalize" /> : <span className="text-muted-foreground">—</span>}
                  {refunded ? (
                    <span className="mt-1 block text-[11px] font-bold text-[#A16207]">
                      Refund {row.refundStatus ?? "issued"}
                      {row.refundAmount !== null ? ` · ${formatPrice(row.refundAmount)}` : ""}
                    </span>
                  ) : null}
                </td>
                <td className="px-4 py-3">
                  <StatusBadge status={row.approvalStatus} className="capitalize" />
                </td>
                <td className="px-4 py-3 text-sm text-muted-foreground">{formatDate(row.createdAt)}</td>
                <td className="px-4 py-3 text-sm text-muted-foreground">
                  {row.approvedAt ? `Approved ${formatDate(row.approvedAt)}` : null}
                  {row.rejectedAt ? `Rejected ${formatDate(row.rejectedAt)}` : null}
                  {row.rejectReason ? <span className="mt-0.5 block max-w-48 truncate text-xs">“{row.rejectReason}”</span> : null}
                  {row.refundedAt ? `Refunded ${formatDate(row.refundedAt)}` : null}
                  {!row.approvedAt && !row.rejectedAt && !row.refundedAt ? "—" : null}
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {row.approvalStatus === "pending" ? (
                      <>
                        <button
                          type="button"
                          onClick={() => setAction({ kind: "approve", row })}
                          disabled={busy}
                          className={`${btn} border-success/40 bg-success/10 text-success hover:bg-success/20 focus-visible:outline-success`}
                        >
                          <CheckCircle2 className="size-3.5" aria-hidden="true" /> Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setReason("");
                            setAction({ kind: "reject", row });
                          }}
                          disabled={busy}
                          className={`${btn} border-danger/40 bg-danger/5 text-danger hover:bg-danger/10 focus-visible:outline-danger`}
                        >
                          <XCircle className="size-3.5" aria-hidden="true" /> Reject
                        </button>
                      </>
                    ) : null}
                    {canRefund ? (
                      <button
                        type="button"
                        onClick={() => setAction({ kind: "refund", row })}
                        disabled={busy}
                        className={`${btn} border-border bg-card text-foreground hover:bg-muted focus-visible:outline-primary`}
                      >
                        <RotateCcw className="size-3.5" aria-hidden="true" /> Refund
                      </button>
                    ) : null}
                    {row.approvalStatus !== "pending" && !canRefund ? (
                      <span className="text-xs font-semibold text-muted-foreground">No actions</span>
                    ) : null}
                  </div>
                </td>
              </tr>
            );
          })}
        </DashboardTable>
      )}

      <ConfirmDialog
        open={action?.kind === "approve" || action?.kind === "refund"}
        onOpenChange={(open) => !open && !busy && setAction(null)}
        title={action?.kind === "refund" ? "Refund this subscription payment?" : "Approve this subscription?"}
        message={
          action?.kind === "refund"
            ? `A full Stripe refund is issued for ${action.row.vendorName || "this seller"} and Premium is revoked. This cannot be undone.`
            : `${action?.row.vendorName || "This seller"} will be upgraded to Premium (${action?.row.subscriptionPlan ?? "premium"}) and get unlimited listings.`
        }
        confirmLabel={action?.kind === "refund" ? "Refund payment" : "Approve subscription"}
        destructive={action?.kind === "refund"}
        busy={busy}
        onConfirm={() => void runAction()}
      />

      {/* Reject with optional reason */}
      <Dialog open={action?.kind === "reject"} onOpenChange={(open) => !open && !busy && setAction(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Reject this subscription?</DialogTitle>
            <DialogDescription>
              {action?.row.vendorName || "This seller"}&apos;s Premium subscription will not be activated (and any active
              Premium is revoked). You can add an optional reason for the record.
            </DialogDescription>
          </DialogHeader>
          <label className="block space-y-1.5">
            <span className="text-sm font-bold text-foreground">Reason (optional)</span>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              maxLength={500}
              placeholder="e.g. Payment could not be verified"
              className="w-full resize-y rounded-xl border border-border bg-card px-3.5 py-2.5 text-[15px] text-foreground outline-none transition placeholder:text-muted-foreground focus:border-primary focus:ring-4 focus:ring-primary/15"
            />
          </label>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={busy} onClick={() => setAction(null)}>
              Cancel
            </Button>
            <Button type="button" variant="destructive" disabled={busy} onClick={() => void runAction()}>
              {busy ? "Working…" : "Reject subscription"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export default function SubscriptionsPage() {
  return (
    <RoleGuard allow={["admin"]}>
      <SubscriptionsContent />
    </RoleGuard>
  );
}
