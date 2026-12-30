"use client";

/**
 * Admin overview: platform-wide stats from /adminDashboardStats, quick links
 * into the moderation tools, and the two queues that need attention first —
 * pending listings and pending seller applications.
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import {
  ArrowRight,
  BadgeCheck,
  BarChart3,
  CircleCheck,
  ClipboardList,
  CreditCard,
  FileCheck2,
  ListChecks,
  Package,
  RotateCcw,
  ShoppingBag,
  Store,
  Timer,
  Users,
  Wallet,
} from "lucide-react";
import { ApiError } from "@/lib/menu-api";
import {
  fetchAdminStats,
  formatPrice,
  formatDate,
  type AdminStats,
} from "@/lib/marketplace-api";
import {
  fetchAdminApplications,
  fetchModerationListings,
  type ModerationListing,
  type AdminApplication,
} from "./admin-api";
import DashboardPageHeader from "../DashboardPageHeader";
import DashboardStatCard from "../DashboardStatCard";
import ErrorState from "../ErrorState";
import LoadingState from "../LoadingState";
import { useDashboardUser } from "../dashboard-user";

type SectionStatus = "loading" | "error" | "ready";

interface TrackedStatus {
  key: string;
  status: Exclude<SectionStatus, "loading">;
}

const QUICK_LINKS = [
  { href: "/dashboard/moderation", label: "Listing moderation", icon: ListChecks, hint: "Approve or reject listings" },
  { href: "/dashboard/applications", label: "Seller applications", icon: FileCheck2, hint: "Review ID documents" },
  { href: "/dashboard/payments", label: "Payments", icon: CreditCard, hint: "Issue refunds" },
  { href: "/dashboard/analytics", label: "Analytics", icon: BarChart3, hint: "Revenue & trends" },
];

export default function AdminOverview() {
  const user = useDashboardUser();

  const [stats, setStats] = useState<AdminStats | null>(null);
  const [pendingListings, setPendingListings] = useState<ModerationListing[]>([]);
  const [pendingApplications, setPendingApplications] = useState<AdminApplication[]>([]);
  const [statusState, setStatusState] = useState<TrackedStatus>({ key: "", status: "ready" });
  const [errorMsg, setErrorMsg] = useState("");
  const [retry, setRetry] = useState(0);

  const requestKey = `${user.id}|${retry}`;
  const status: SectionStatus = statusState.key === requestKey ? statusState.status : "loading";

  useEffect(() => {
    const ac = new AbortController();
    Promise.all([
      fetchAdminStats(ac.signal),
      fetchModerationListings({ status: "pending", limit: 5 }, ac.signal),
      fetchAdminApplications({ status: "pending", limit: 5 }, ac.signal),
    ])
      .then(([s, listings, applications]) => {
        if (ac.signal.aborted) return;
        setStats(s);
        setPendingListings(listings.items);
        setPendingApplications(applications.items);
        setStatusState({ key: requestKey, status: "ready" });
      })
      .catch((e: unknown) => {
        if (ac.signal.aborted || (e as Error).name === "AbortError") return;
        setErrorMsg(e instanceof ApiError ? e.message : "Couldn't load platform statistics.");
        setStatusState({ key: requestKey, status: "error" });
      });
    return () => ac.abort();
  }, [requestKey]);

  const load = () => setRetry((n) => n + 1);

  return (
    <>
      <DashboardPageHeader
        title="Admin Overview"
        description={`Welcome back, ${user.name.split(" ")[0]}. Platform-wide numbers at a glance.`}
        action={
          <Link
            href="/dashboard/moderation"
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-white transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <Timer className="size-4" aria-hidden="true" /> Review queue
          </Link>
        }
      />

      {status === "loading" ? (
        <LoadingState label="Loading platform statistics…" />
      ) : status === "error" || !stats ? (
        <ErrorState
          title="Couldn't load statistics"
          message={errorMsg || "The admin statistics endpoint is unavailable."}
          onRetry={load}
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <DashboardStatCard label="Total Users" value={stats.totalUsers} icon={Users} tone="primary" index={0} />
            <DashboardStatCard label="Sellers" value={stats.totalSellers} icon={Store} tone="secondary" index={1} />
            <DashboardStatCard label="Buyers" value={stats.totalBuyers} icon={ShoppingBag} tone="muted" index={2} />
            <DashboardStatCard label="Total Listings" value={stats.totalListings} icon={Package} tone="primary" index={3} />
            <DashboardStatCard
              label="Pending Listings"
              value={stats.pendingListings ?? 0}
              icon={Timer}
              tone="warning"
              index={4}
              hint={(stats.pendingListings ?? 0) > 0 ? "Waiting for review" : "Queue is clear"}
            />
            <DashboardStatCard label="Total Orders" value={stats.totalOrders} icon={ClipboardList} tone="success" index={5} />
            <DashboardStatCard label="Paid Orders" value={stats.paidOrders} icon={BadgeCheck} tone="success" index={6} />
            <DashboardStatCard label="Gross Revenue" value={formatPrice(stats.grossRevenue)} icon={Wallet} tone="success" index={7} hint="All paid payments" />
            <DashboardStatCard label="Refunded Revenue" value={formatPrice(stats.refundedRevenue)} icon={RotateCcw} tone="danger" index={8} hint="Returned to buyers" />
          </div>

          {/* Quick links */}
          <motion.section
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.1 }}
            className="mt-6 rounded-2xl border border-border bg-card p-5"
          >
            <h2 className="text-base font-extrabold text-foreground">Quick Actions</h2>
            <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
              {QUICK_LINKS.map(({ href, label, icon: Icon, hint }) => (
                <Link
                  key={href}
                  href={href}
                  className="group flex items-center gap-3 rounded-xl border border-border bg-card p-3 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <span className="inline-flex size-9 shrink-0 place-items-center rounded-lg bg-pink-light text-primary">
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-extrabold text-foreground">{label}</span>
                    <span className="block truncate text-xs text-muted-foreground">{hint}</span>
                  </span>
                  <ArrowRight className="ml-auto size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden="true" />
                </Link>
              ))}
            </div>
          </motion.section>

          {/* Recent activity */}
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <motion.section
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.16 }}
              className="rounded-2xl border border-border bg-card p-5"
            >
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-base font-extrabold text-foreground">Latest Pending Listings</h2>
                <Link
                  href="/dashboard/moderation"
                  className="inline-flex items-center gap-1 text-sm font-bold text-primary transition-colors hover:text-primary-hover"
                >
                  Moderate <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </div>
              {pendingListings.length === 0 ? (
                <div className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
                  <CircleCheck className="size-4 text-success" aria-hidden="true" /> Nothing is waiting for review.
                </div>
              ) : (
                <ul className="mt-3 divide-y divide-border">
                  {pendingListings.map((l) => (
                    <li key={l.id} className="flex items-center gap-3 py-2.5">
                      {l.image ? (
                        // Plain <img>: remote listing images are not on the next/image allowlist.
                        <img src={l.image} alt="" className="size-9 shrink-0 rounded-lg object-cover" />
                      ) : (
                        <span className="inline-flex size-9 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
                          <Package className="size-4" aria-hidden="true" />
                        </span>
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-bold text-foreground">{l.title}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {l.sellerName ?? "Unknown seller"} · {formatDate(l.createdAt)}
                        </span>
                      </span>
                      <span className="shrink-0 text-sm font-extrabold text-primary">{formatPrice(l.price)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </motion.section>

            <motion.section
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.22 }}
              className="rounded-2xl border border-border bg-card p-5"
            >
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-base font-extrabold text-foreground">Latest Seller Applications</h2>
                <Link
                  href="/dashboard/applications"
                  className="inline-flex items-center gap-1 text-sm font-bold text-primary transition-colors hover:text-primary-hover"
                >
                  Review <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </div>
              {pendingApplications.length === 0 ? (
                <div className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
                  <CircleCheck className="size-4 text-success" aria-hidden="true" /> No pending applications.
                </div>
              ) : (
                <ul className="mt-3 divide-y divide-border">
                  {pendingApplications.map((a) => (
                    <li key={a.id} className="flex items-center gap-3 py-2.5">
                      <span className="inline-flex size-9 shrink-0 place-items-center rounded-lg bg-pink-light text-primary">
                        <Store className="size-4" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-bold text-foreground">{a.businessName}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {a.userName ?? "Unknown applicant"} · {formatDate(a.createdAt)}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </motion.section>
          </div>
        </>
      )}
    </>
  );
}
