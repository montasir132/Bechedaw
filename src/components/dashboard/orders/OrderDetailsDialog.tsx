"use client";

/**
 * Shared order-details dialog for the buyer and seller order pages:
 * GET /getOrderDetails/:id → listing snapshot, address, payment info and
 * fulfilment dates. Open by passing an order id (null closes it).
 */

import { useEffect, useState } from "react";
import { Package } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ApiError } from "@/lib/menu-api";
import { fetchOrderDetails, formatDate, formatPrice, type Order } from "@/lib/marketplace-api";
import StatusBadge from "../StatusBadge";
import ErrorState from "../ErrorState";
import LoadingState from "../LoadingState";

interface OrderDetailsDialogProps {
  /** Order to load — null keeps the dialog closed. */
  orderId: string | null;
  onOpenChange: (open: boolean) => void;
}

/** Server's details payload payment shape (alias kept for readability). */
type PaymentInfo = NonNullable<Order["payment"]>;

function InfoCell({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-border bg-muted/40 px-4 py-3">
      <p className="text-[11px] font-extrabold tracking-wider text-muted-foreground uppercase">{label}</p>
      <div className="mt-1 text-sm font-bold break-words text-foreground">{children}</div>
    </div>
  );
}

export default function OrderDetailsDialog({ orderId, onOpenChange }: OrderDetailsDialogProps) {
  const [order, setOrder] = useState<Order | null>(null);
  const [state, setState] = useState<{ key: string; status: "error" | "ready"; message?: string }>({
    key: "",
    status: "ready",
  });
  const [retry, setRetry] = useState(0);

  const requestKey = orderId ? `${orderId}|${retry}` : "";
  // Derived loading: the tracked status belongs to an older request until this
  // one resolves (never setState synchronously inside the effect).
  const status: "loading" | "error" | "ready" = !orderId
    ? "ready"
    : state.key === requestKey
      ? state.status
      : "loading";

  useEffect(() => {
    if (!orderId) return;
    const ac = new AbortController();
    fetchOrderDetails(orderId, ac.signal)
      .then((o) => {
        if (ac.signal.aborted) return;
        setOrder(o);
        setState({ key: `${orderId}|${retry}`, status: "ready" });
      })
      .catch((e: unknown) => {
        if (ac.signal.aborted || (e as Error).name === "AbortError") return;
        setOrder(null);
        setState({
          key: `${orderId}|${retry}`,
          status: "error",
          message: e instanceof ApiError ? e.message : "Couldn't load this order.",
        });
      });
    return () => ac.abort();
  }, [orderId, retry]);

  const payment = order?.payment as PaymentInfo | null | undefined;

  return (
    <Dialog open={orderId !== null} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Order details</DialogTitle>
          <DialogDescription>Everything we have on this order — shipping, payment and fulfilment.</DialogDescription>
        </DialogHeader>

        {status === "loading" ? (
          <LoadingState label="Loading order…" className="min-h-48 border-0" />
        ) : status === "error" || !order ? (
          <ErrorState
            title="Couldn't load this order"
            message={state.message}
            onRetry={() => setRetry((n) => n + 1)}
            className="py-8"
          />
        ) : (
          <div className="space-y-4">
            {/* Listing snapshot */}
            <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/40 p-3">
              {order.listingImage ? (
                // Plain <img>: seller image URLs are not on the next/image allowlist.
                <img
                  src={order.listingImage}
                  alt={order.listingTitle}
                  loading="lazy"
                  className="size-14 shrink-0 rounded-lg object-cover"
                />
              ) : (
                <span className="grid size-14 shrink-0 place-items-center rounded-lg bg-pink-light text-primary">
                  <Package className="size-6" aria-hidden="true" />
                </span>
              )}
              <div className="min-w-0">
                <p className="truncate text-sm font-extrabold text-foreground">{order.listingTitle}</p>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <span className="text-sm font-bold text-primary">{formatPrice(order.amount)}</span>
                  {order.listing ? <StatusBadge status={order.listing.status} /> : null}
                </div>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <InfoCell label="Order status">
                <StatusBadge status={order.status} className="capitalize" />
              </InfoCell>
              <InfoCell label="Payment status">
                <StatusBadge status={order.paymentStatus} className="capitalize" />
              </InfoCell>
              <InfoCell label="Shipping address">{order.shippingAddress || "—"}</InfoCell>
              <InfoCell label="Placed on">{formatDate(order.createdAt)}</InfoCell>
              {order.buyerName ? <InfoCell label="Buyer">{order.buyerName}</InfoCell> : null}
              {order.sellerName ? <InfoCell label="Seller">{order.sellerName}</InfoCell> : null}
            </div>

            {/* Payment info */}
            <div className="rounded-xl border border-border p-4">
              <p className="text-[11px] font-extrabold tracking-wider text-muted-foreground uppercase">Payment</p>
              {payment ? (
                <div className="mt-2 grid gap-2 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-muted-foreground">Amount</span>
                    <span className="font-extrabold text-foreground">
                      {formatPrice(payment.amount ?? order.amount)} {order.currency.toUpperCase()}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-muted-foreground">Status</span>
                    <StatusBadge status={payment.status ?? order.paymentStatus} className="capitalize" />
                  </div>
                  {payment.method ? (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-muted-foreground">Method</span>
                      <span className="font-bold text-foreground capitalize">{payment.method}</span>
                    </div>
                  ) : null}
                  {payment.transactionId ? (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-muted-foreground">Reference</span>
                      <span className="font-mono text-xs break-all text-foreground">
                        {payment.transactionId}
                      </span>
                    </div>
                  ) : null}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-muted-foreground">Paid on</span>
                    <span className="font-bold text-foreground">{formatDate(payment.paidAt ?? null)}</span>
                  </div>
                </div>
              ) : (
                <p className="mt-2 text-sm text-muted-foreground">No payment record yet for this order.</p>
              )}
            </div>

            <p className="text-xs text-muted-foreground">
              Order ID <span className="font-mono break-all">{order.id}</span>
              {order.updatedAt ? <> · Last updated {formatDate(order.updatedAt)}</> : null}
            </p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
