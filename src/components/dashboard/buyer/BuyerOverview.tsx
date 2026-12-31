"use client";

/**
 * Buyer dashboard overview: GET /buyerDashboardStats (totals + status
 * breakdown + spend + reviews) and the five most recent orders from
 * GET /getMyOrders, plus quick links into the buying tools.
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { ArrowRight, Heart, PackageCheck, ShoppingBag, Star, Store, Wallet } from "lucide-react";
import { ApiError } from "@/lib/menu-api";
import {
  fetchBuyerStats,
  fetchMyOrders,
  formatDate,
  formatPrice,
  type BuyerStats,
  type Order,
} from "@/lib/marketplace-api";
import DashboardPageHeader from "../DashboardPageHeader";
import DashboardStatCard from "../DashboardStatCard";
import DashboardTable from "../DashboardTable";
import EmptyState from "../EmptyState";
import ErrorState from "../ErrorState";
import LoadingState from "../LoadingState";
import StatusBadge from "../StatusBadge";
import { useDashboardUser } from "../dashboard-user";

type SectionStatus = "loading" | "error" | "ready";

interface TrackedStatus {
  key: string;
  status: Exclude<SectionStatus, "loading">;
}

const RECENT_LIMIT = 5;

/** Status pills straight from the buyer stats payload (0-counts included). */
const STATUS_KEYS = [
  { key: "pendingOrders", status: "pending" },
  { key: "confirmedOrders", status: "confirmed" },
  { key: "preparingOrders", status: "preparing" },
  { key: "shippedOrders", status: "shipped" },
  { key: "deliveredOrders", status: "delivered" },
  { key: "cancelledOrders", status: "cancelled" },
  { key: "refundedOrders", status: "refunded" },
] as const satisfies readonly { key: keyof BuyerStats; status: string }[];

export default function BuyerOverview() {
  const user = useDashboardUser();

  const [stats, setStats] = useState<BuyerStats | null>(null);
  const [statsState, setStatsState] = useState<TrackedStatus>({ key: "", status: "ready" });
  const [statsError, setStatsError] = useState("");

  const [orders, setOrders] = useState<Order[] | null>(null);
  const [ordersState, setOrdersState] = useState<TrackedStatus>({ key: "", status: "ready" });
  const [ordersError, setOrdersError] = useState("");

  const [retry, setRetry] = useState(0);

  const statsKey = `${user.id}|stats|${retry}`;
  const ordersKey = `${user.id}|orders|${retry}`;
  const statsStatus: SectionStatus = statsState.key === statsKey ? statsState.status : "loading";
  const ordersStatus: SectionStatus = ordersState.key === ordersKey ? ordersState.status : "loading";

  useEffect(() => {
    const ac = new AbortController();
    fetchBuyerStats(ac.signal)
      .then((s) => {
        if (ac.signal.aborted) return;
        setStats(s);
        setStatsState({ key: statsKey, status: "ready" });
      })
      .catch((e: unknown) => {
        if (ac.signal.aborted || (e as Error).name === "AbortError") return;
        setStatsError(e instanceof ApiError ? e.message : "Couldn't load your statistics.");
        setStatsState({ key: statsKey, status: "error" });
      });
    return () => ac.abort();
  }, [statsKey]);

  useEffect(() => {
    const ac = new AbortController();
    fetchMyOrders({ limit: RECENT_LIMIT }, ac.signal)
      .then((r) => {
        if (ac.signal.aborted) return;
        setOrders(r.items);
        setOrdersState({ key: ordersKey, status: "ready" });
      })
      .catch((e: unknown) => {
        if (ac.signal.aborted || (e as Error).name === "AbortError") return;
        setOrdersError(e instanceof ApiError ? e.message : "Couldn't load your recent orders.");
        setOrdersState({ key: ordersKey, status: "error" });
      });
    return () => ac.abort();
  }, [ordersKey]);

  const load = () => setRetry((n) => n + 1);

  return (
    <>
      <DashboardPageHeader
        title="Buyer Overview"
        description={`Welcome back, ${user.name.split(" ")[0]}. Your orders, spend and reviews at a glance.`}
        action={
          <Link
            href="/marketplace"
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-white transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <Store className="size-4" aria-hidden="true" /> Browse marketplace
          </Link>
        }
      />

      {/* ------------------------------ statistics ----------------------------- */}
      {statsStatus === "loading" ? (
        <LoadingState label="Loading your statistics…" />
      ) : statsStatus === "error" || !stats ? (
        <ErrorState title="Couldn't load statistics" message={statsError} onRetry={load} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <DashboardStatCard label="Total Orders" value={stats.totalOrders} icon={ShoppingBag} tone="primary" index={0} />
            <DashboardStatCard
              label="Total Spent"
              value={formatPrice(stats.totalSpent)}
              icon={Wallet}
              tone="success"
              index={1}
              hint="Completed payments"
            />
            <DashboardStatCard
              label="In Transit"
              value={stats.confirmedOrders + (stats.preparingOrders ?? 0) + stats.shippedOrders}
              icon={PackageCheck}
              tone="secondary"
              index={2}
              hint="Confirmed, preparing or shipped"
            />
            <DashboardStatCard label="Reviews Written" value={stats.reviewsWritten} icon={Star} tone="warning" index={3} />
          </div>

          {/* Status breakdown */}
          <motion.section
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.08 }}
            className="mt-6 rounded-2xl border border-border bg-card p-5"
          >
            <h2 className="text-base font-extrabold text-foreground">Orders by status</h2>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {STATUS_KEYS.map(({ key, status }) => (
                <span
                  key={status}
                  className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border bg-muted/50 px-3 text-xs font-bold text-muted-foreground"
                >
                  <StatusBadge status={status} className="h-5 border-0 bg-transparent px-0" />
                  <span className="text-foreground">{stats[key] ?? 0}</span>
                </span>
              ))}
            </div>
          </motion.section>
        </>
      )}

      {/* ---------------------------- recent orders ---------------------------- */}
      <section className="mt-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-extrabold text-foreground">Recent orders</h2>
          <Link
            href="/dashboard/orders"
            className="inline-flex items-center gap-1 text-sm font-bold text-primary transition-colors hover:text-primary-hover"
          >
            View all orders <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>

        {ordersStatus === "loading" ? (
          <LoadingState label="Loading your recent orders…" />
        ) : ordersStatus === "error" ? (
          <ErrorState title="Couldn't load recent orders" message={ordersError} onRetry={load} />
        ) : (orders?.length ?? 0) === 0 ? (
          <EmptyState
            icon={ShoppingBag}
            title="No orders yet"
            description="When you buy something it will show up here."
            action={
              <Link
                href="/marketplace"
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-bold text-white transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                Start shopping
              </Link>
            }
          />
        ) : (
          <DashboardTable headers={["Listing", "Amount", "Status", "Date"]} minWidth={560}>
            {(orders ?? []).map((o) => (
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
                        className="line-clamp-2 text-sm font-extrabold text-foreground transition-colors hover:text-primary"
                      >
                        {o.listingTitle}
                      </Link>
                    ) : (
                      <span className="line-clamp-2 text-sm font-extrabold text-foreground">{o.listingTitle}</span>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3 font-bold text-foreground">{formatPrice(o.amount)}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={o.status} className="capitalize" />
                </td>
                <td className="px-4 py-3 text-muted-foreground">{formatDate(o.createdAt)}</td>
              </tr>
            ))}
          </DashboardTable>
        )}
      </section>

      {/* ----------------------------- quick links ----------------------------- */}
      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, delay: 0.14 }}
        className="mt-6 rounded-2xl border border-border bg-card p-5"
      >
        <h2 className="text-base font-extrabold text-foreground">Quick actions</h2>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          <Link
            href="/dashboard/wishlist"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-bold text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <Heart className="size-4 text-primary" aria-hidden="true" /> Wishlist
          </Link>
          <Link
            href="/marketplace"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-bold text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <Store className="size-4 text-primary" aria-hidden="true" /> Marketplace
          </Link>
          <Link
            href="/dashboard/reviews"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-bold text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <Star className="size-4 text-primary" aria-hidden="true" /> My reviews
          </Link>
        </div>
      </motion.section>
    </>
  );
}
