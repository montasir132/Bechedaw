"use client";

/**
 * Seller dashboard overview: GET /sellerDashboardStats (listing funnel,
 * orders, revenue, plan), the five most recent orders from
 * GET /getSellerOrders, the pending-moderation notice and quick links.
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import {
  ArrowRight,
  ClipboardList,
  FileCheck2,
  Package,
  PackageCheck,
  PlusCircle,
  Sparkles,
  Timer,
  Wallet,
} from "lucide-react";
import { ApiError } from "@/lib/menu-api";
import {
  fetchSellerOrders,
  fetchSellerStats,
  formatDate,
  formatPrice,
  type Order,
  type SellerStats,
} from "@/lib/marketplace-api";
import DashboardPageHeader from "../DashboardPageHeader";
import PremiumSellerBadge from "@/components/shared/PremiumSellerBadge";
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

export default function SellerOverview() {
  const user = useDashboardUser();

  const [stats, setStats] = useState<SellerStats | null>(null);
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
    fetchSellerStats(ac.signal)
      .then((s) => {
        if (ac.signal.aborted) return;
        setStats(s);
        setStatsState({ key: statsKey, status: "ready" });
      })
      .catch((e: unknown) => {
        if (ac.signal.aborted || (e as Error).name === "AbortError") return;
        setStatsError(e instanceof ApiError ? e.message : "Couldn't load your seller statistics.");
        setStatsState({ key: statsKey, status: "error" });
      });
    return () => ac.abort();
  }, [statsKey]);

  useEffect(() => {
    const ac = new AbortController();
    fetchSellerOrders({ limit: RECENT_LIMIT }, ac.signal)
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
  const premium = stats?.subscriptionPlan === "premium";

  return (
    <>
      <DashboardPageHeader
        title="Seller Overview"
        description={`Welcome back, ${user.name.split(" ")[0]}. Listings, orders and revenue for your storefront.`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            {premium ? <PremiumSellerBadge size="md" /> : null}
            <Link
              href="/dashboard/listings/new"
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-white transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <PlusCircle className="size-4" aria-hidden="true" /> Add listing
            </Link>
          </div>
        }
      />

      {/* ------------------------------ statistics ----------------------------- */}
      {statsStatus === "loading" ? (
        <LoadingState label="Loading your seller statistics…" />
      ) : statsStatus === "error" || !stats ? (
        <ErrorState title="Couldn't load statistics" message={statsError} onRetry={load} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <DashboardStatCard label="Active Listings" value={stats.activeListings} icon={Package} tone="primary" index={0} hint={`${stats.totalListings} total`} />
            <DashboardStatCard
              label="Pending Review"
              value={stats.pendingListings}
              icon={Timer}
              tone="warning"
              index={1}
              hint={stats.pendingListings > 0 ? "Waiting for admin approval" : "Queue is clear"}
            />
            <DashboardStatCard label="Sold Listings" value={stats.soldListings} icon={PackageCheck} tone="success" index={2} />
            <DashboardStatCard
              label="Total Orders"
              value={stats.totalOrders}
              icon={ClipboardList}
              tone="secondary"
              index={3}
              hint={
                (stats.preparingOrders ?? 0) > 0
                  ? `${stats.preparingOrders} preparing · ${stats.deliveredOrders} delivered`
                  : `${stats.deliveredOrders} delivered`
              }
            />
            <DashboardStatCard label="Revenue" value={formatPrice(stats.revenue)} icon={Wallet} tone="success" index={4} hint={`From ${stats.paidCount} payment${stats.paidCount === 1 ? "" : "s"}`} />
            <DashboardStatCard
              label="Subscription"
              value={premium ? "Premium" : "Free"}
              icon={Sparkles}
              tone={premium ? "secondary" : "muted"}
              index={5}
              hint={
                premium
                  ? "Unlimited listings"
                  : stats.freeSlots
                    ? `${stats.freeSlots.remaining ?? 0} of ${stats.freeSlots.limit} free listings left`
                    : "3 free listings"
              }
            />
          </div>

          {/* Pending moderation notice */}
          {stats.pendingListings > 0 ? (
            <motion.section
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.1 }}
              role="status"
              className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#EAB308]/40 bg-[#EAB308]/5 px-5 py-4"
            >
              <div className="flex items-start gap-3">
                <Timer className="mt-0.5 size-5 shrink-0 text-[#A16207]" aria-hidden="true" />
                <div>
                  <p className="text-sm font-extrabold text-[#A16207]">
                    {stats.pendingListings} listing{stats.pendingListings === 1 ? "" : "s"} waiting for admin approval
                  </p>
                  <p className="mt-0.5 text-sm leading-6 text-muted-foreground">
                    New listings stay hidden from the marketplace until an admin reviews them. You will see the
                    decision (and any note) on My Listings.
                  </p>
                </div>
              </div>
              <Link
                href="/dashboard/listings?status=pending"
                className="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl border border-[#EAB308]/50 bg-card px-4 text-sm font-bold text-[#A16207] transition-colors hover:bg-[#EAB308]/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A16207]"
              >
                Review queue <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </motion.section>
          ) : null}
        </>
      )}

      {/* ---------------------------- recent orders ---------------------------- */}
      <section className="mt-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-extrabold text-foreground">Recent orders</h2>
          <Link
            href="/dashboard/seller-orders"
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
            icon={ClipboardList}
            title="No orders yet"
            description="Orders for your listings will appear here as buyers check out."
          />
        ) : (
          <DashboardTable headers={["Listing", "Buyer", "Amount", "Status", "Date"]} minWidth={760}>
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
                        <Package className="size-5" aria-hidden="true" />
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
                <td className="px-4 py-3 text-muted-foreground">{o.buyerName || "—"}</td>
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
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <Link
            href="/dashboard/listings/new"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-bold text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <PlusCircle className="size-4 text-primary" aria-hidden="true" /> Add listing
          </Link>
          <Link
            href="/dashboard/listings"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-bold text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <Package className="size-4 text-primary" aria-hidden="true" /> My listings
          </Link>
          <Link
            href="/dashboard/seller-orders"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-bold text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <ClipboardList className="size-4 text-primary" aria-hidden="true" /> Orders
          </Link>
          <Link
            href="/dashboard/application"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-bold text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <FileCheck2 className="size-4 text-primary" aria-hidden="true" /> Application
          </Link>
        </div>
      </motion.section>
    </>
  );
}
