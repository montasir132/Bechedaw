"use client";

/**
 * Admin "Analytics": GET /getMarketplaceAnalytics?days=7|30|90 — MongoDB
 * aggregation output (daily revenue, top categories/sellers, orders & listings
 * by status, users by role, review average, pending work). Rendered with plain
 * Tailwind bars/tables — no chart libraries.
 */

import { useEffect, useState, type ReactNode } from "react";
import {
  ClipboardList,
  FileCheck2,
  Package,
  Star,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import { ApiError } from "@/lib/menu-api";
import { fetchMarketplaceAnalytics, formatPrice } from "@/lib/marketplace-api";
import DashboardPageHeader from "@/components/dashboard/DashboardPageHeader";
import DashboardStatCard from "@/components/dashboard/DashboardStatCard";
import ErrorState from "@/components/dashboard/ErrorState";
import LoadingState from "@/components/dashboard/LoadingState";
import { RoleGuard } from "@/components/dashboard/dashboard-user";

const DAY_OPTIONS = [7, 30, 90] as const;

/** Exact shape of the analytics `data` payload (see analytics.service.js). */
interface Analytics {
  windowDays: number;
  revenue: { daily: { date: string; revenue: number; count: number }[]; total: number };
  topCategories: { category: string; listings: number; sold: number; avgPrice: number }[];
  topSellers: { sellerId: string; name: string | null; revenue: number; sales: number }[];
  ordersByStatus: Record<string, number>;
  listingsByStatus: Record<string, number>;
  usersByRole: { user: number; seller: number; admin: number };
  reviews: { average: number; count: number };
  pendingApplications: number;
}

/** Defensive reader: every field falls back so a partial payload still renders. */
function parse(raw: Record<string, unknown>): Analytics {
  const revenue = (raw.revenue ?? {}) as Partial<Analytics["revenue"]>;
  const reviews = (raw.reviews ?? {}) as Partial<Analytics["reviews"]>;
  const roles = (raw.usersByRole ?? {}) as Partial<Analytics["usersByRole"]>;
  return {
    windowDays: Number(raw.windowDays) || 30,
    revenue: {
      daily: Array.isArray(revenue.daily) ? revenue.daily : [],
      total: Number(revenue.total) || 0,
    },
    topCategories: Array.isArray(raw.topCategories) ? raw.topCategories : [],
    topSellers: Array.isArray(raw.topSellers) ? raw.topSellers : [],
    ordersByStatus: (raw.ordersByStatus ?? {}) as Record<string, number>,
    listingsByStatus: (raw.listingsByStatus ?? {}) as Record<string, number>,
    usersByRole: { user: Number(roles.user) || 0, seller: Number(roles.seller) || 0, admin: Number(roles.admin) || 0 },
    reviews: { average: Number(reviews.average) || 0, count: Number(reviews.count) || 0 },
    pendingApplications: Number(raw.pendingApplications) || 0,
  };
}

const sum = (m: Record<string, number>) => Object.values(m).reduce((s, n) => s + (Number(n) || 0), 0);

const panelClass = "rounded-2xl border border-border bg-card p-5";

function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="text-base font-extrabold text-foreground">{children}</h2>;
}

/** Horizontal breakdown bars (label · bar · value) — pure divs. */
function StatusBars({ data, accentClass }: { data: Record<string, number>; accentClass: string }) {
  const entries = Object.entries(data).sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...entries.map(([, n]) => n));
  if (entries.length === 0) return <p className="mt-3 text-sm text-muted-foreground">No data in this window.</p>;
  return (
    <ul className="mt-4 space-y-3">
      {entries.map(([label, n]) => (
        <li key={label}>
          <div className="flex items-baseline justify-between gap-2">
            <span className="truncate text-sm font-bold capitalize text-foreground">{label}</span>
            <span className="text-sm font-extrabold text-foreground">{n}</span>
          </div>
          <div
            className="mt-1 h-2.5 w-full overflow-hidden rounded-full bg-muted"
            role="img"
            aria-label={`${label}: ${n}`}
          >
            <div className={`h-full rounded-full ${accentClass}`} style={{ width: `${Math.round((n / max) * 100)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function AnalyticsContent() {
  const [days, setDays] = useState<number>(30);
  const [data, setData] = useState<Analytics | null>(null);
  const [statusState, setStatusState] = useState<{ key: string; status: "error" | "ready" }>({ key: "", status: "ready" });
  const [errorMsg, setErrorMsg] = useState("");
  const [retry, setRetry] = useState(0);

  const requestKey = `${days}|${retry}`;
  const sectionStatus: "loading" | "error" | "ready" =
    statusState.key === requestKey ? statusState.status : "loading";

  useEffect(() => {
    const ac = new AbortController();
    fetchMarketplaceAnalytics(days, ac.signal)
      .then((raw) => {
        if (ac.signal.aborted) return;
        setData(parse(raw));
        setStatusState({ key: requestKey, status: "ready" });
      })
      .catch((e: unknown) => {
        if (ac.signal.aborted || (e as Error).name === "AbortError") return;
        setErrorMsg(e instanceof ApiError ? e.message : "Couldn't load analytics.");
        setStatusState({ key: requestKey, status: "error" });
      });
    return () => ac.abort();
  }, [requestKey, days]);

  const totalOrders = data ? sum(data.ordersByStatus) : 0;
  const totalListings = data ? sum(data.listingsByStatus) : 0;
  const totalUsers = data ? data.usersByRole.user + data.usersByRole.seller + data.usersByRole.admin : 0;

  // Daily revenue bars (empty days simply have no bar).
  const daily = data?.revenue.daily ?? [];
  const maxDaily = Math.max(1, ...daily.map((d) => d.revenue));

  return (
    <>
      <DashboardPageHeader
        title="Analytics"
        description="Revenue, orders, listings and community trends computed from live marketplace data."
        action={
          <div className="inline-flex items-center gap-1 rounded-xl border border-border bg-card p-1" role="group" aria-label="Select time window">
            {DAY_OPTIONS.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDays(d)}
                aria-pressed={days === d}
                className={`h-9 rounded-lg px-3 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                  days === d ? "bg-primary text-white" : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                {d}d
              </button>
            ))}
          </div>
        }
      />

      {sectionStatus === "loading" ? (
        <LoadingState label="Loading analytics…" />
      ) : sectionStatus === "error" || !data ? (
        <ErrorState title="Couldn't load analytics" message={errorMsg} onRetry={() => setRetry((n) => n + 1)} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <DashboardStatCard
              label={`Revenue (${days}d)`}
              value={formatPrice(data.revenue.total)}
              icon={Wallet}
              tone="success"
              index={0}
              hint={`${daily.length} day${daily.length === 1 ? "" : "s"} with sales`}
            />
            <DashboardStatCard label={`Orders (${days}d)`} value={totalOrders} icon={ClipboardList} tone="primary" index={1} />
            <DashboardStatCard label="Listings" value={totalListings} icon={Package} tone="secondary" index={2} />
            <DashboardStatCard label="Users" value={totalUsers} icon={Users} tone="primary" index={3} />
            <DashboardStatCard
              label="Review Average"
              value={`${data.reviews.average} ★`}
              icon={Star}
              tone="warning"
              index={4}
              hint={`${data.reviews.count} review${data.reviews.count === 1 ? "" : "s"}`}
            />
            <DashboardStatCard
              label="Pending Applications"
              value={data.pendingApplications}
              icon={FileCheck2}
              tone={data.pendingApplications > 0 ? "warning" : "muted"}
              index={5}
              hint={data.pendingApplications > 0 ? "Waiting for a decision" : "Queue is clear"}
            />
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            {/* Daily revenue */}
            <section className={`${panelClass} lg:col-span-2`}>
              <div className="flex items-center justify-between gap-3">
                <SectionTitle>Daily Revenue</SectionTitle>
                <span className="text-sm font-bold text-muted-foreground">
                  {formatPrice(data.revenue.total)} over {days} days
                </span>
              </div>
              {daily.length === 0 ? (
                <p className="mt-3 text-sm text-muted-foreground">No paid orders in this window.</p>
              ) : (
                <>
                  <div className="mt-4 flex h-40 items-end gap-1.5 overflow-x-auto" role="img" aria-label="Daily revenue bar chart">
                    {daily.map((d) => (
                      <div
                        key={d.date}
                        className="group relative min-w-3 flex-1 rounded-t-md bg-primary/85 transition-colors hover:bg-primary"
                        style={{ height: `${Math.max(4, Math.round((d.revenue / maxDaily) * 100))}%` }}
                        title={`${d.date}: ${formatPrice(d.revenue)} (${d.count} payment${d.count === 1 ? "" : "s"})`}
                      >
                        <span className="pointer-events-none absolute -top-6 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded bg-foreground px-1.5 py-0.5 text-[10px] font-bold text-background group-hover:block">
                          {formatPrice(d.revenue)}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="mt-2 flex justify-between text-xs font-semibold text-muted-foreground">
                    <span>{daily[0]?.date}</span>
                    <span>{daily[daily.length - 1]?.date}</span>
                  </div>
                </>
              )}
            </section>

            {/* Orders by status */}
            <section className={panelClass}>
              <SectionTitle>Orders by Status</SectionTitle>
              <StatusBars data={data.ordersByStatus} accentClass="bg-primary" />
            </section>

            {/* Listings by status */}
            <section className={panelClass}>
              <SectionTitle>Listings by Status</SectionTitle>
              <StatusBars data={data.listingsByStatus} accentClass="bg-secondary" />
            </section>

            {/* Users by role */}
            <section className={panelClass}>
              <SectionTitle>Users by Role</SectionTitle>
              <StatusBars
                data={{ buyers: data.usersByRole.user, sellers: data.usersByRole.seller, admins: data.usersByRole.admin }}
                accentClass="bg-pink-light"
              />
            </section>

            {/* Top categories */}
            <section className={panelClass}>
              <SectionTitle>Top Categories</SectionTitle>
              {data.topCategories.length === 0 ? (
                <p className="mt-3 text-sm text-muted-foreground">No approved listings yet.</p>
              ) : (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-border">
                        <th scope="col" className="py-2 pr-3 text-[11px] font-extrabold uppercase tracking-wider text-muted-foreground">Category</th>
                        <th scope="col" className="py-2 pr-3 text-right text-[11px] font-extrabold uppercase tracking-wider text-muted-foreground">Listings</th>
                        <th scope="col" className="py-2 pr-3 text-right text-[11px] font-extrabold uppercase tracking-wider text-muted-foreground">Sold</th>
                        <th scope="col" className="py-2 text-right text-[11px] font-extrabold uppercase tracking-wider text-muted-foreground">Avg Price</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {data.topCategories.map((c) => (
                        <tr key={c.category}>
                          <td className="py-2 pr-3 font-bold text-foreground">{c.category}</td>
                          <td className="py-2 pr-3 text-right font-semibold text-muted-foreground">{c.listings}</td>
                          <td className="py-2 pr-3 text-right font-semibold text-muted-foreground">{c.sold}</td>
                          <td className="py-2 text-right font-extrabold text-foreground">{formatPrice(c.avgPrice)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Top sellers */}
            <section className={`${panelClass} lg:col-span-2`}>
              <div className="flex items-center gap-2">
                <SectionTitle>Top Sellers</SectionTitle>
                <TrendingUp className="size-4 text-success" aria-hidden="true" />
              </div>
              {data.topSellers.length === 0 ? (
                <p className="mt-3 text-sm text-muted-foreground">No paid sales yet.</p>
              ) : (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-border">
                        <th scope="col" className="py-2 pr-3 text-[11px] font-extrabold uppercase tracking-wider text-muted-foreground">#</th>
                        <th scope="col" className="py-2 pr-3 text-[11px] font-extrabold uppercase tracking-wider text-muted-foreground">Seller</th>
                        <th scope="col" className="py-2 pr-3 text-right text-[11px] font-extrabold uppercase tracking-wider text-muted-foreground">Sales</th>
                        <th scope="col" className="py-2 text-right text-[11px] font-extrabold uppercase tracking-wider text-muted-foreground">Revenue</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {data.topSellers.map((s, i) => (
                        <tr key={s.sellerId}>
                          <td className="py-2 pr-3 font-bold text-muted-foreground">{i + 1}</td>
                          <td className="py-2 pr-3">
                            <span className="block truncate font-bold text-foreground">{s.name ?? "Unknown seller"}</span>
                          </td>
                          <td className="py-2 pr-3 text-right font-semibold text-muted-foreground">{s.sales}</td>
                          <td className="py-2 text-right font-extrabold text-foreground">{formatPrice(s.revenue)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </>
  );
}

export default function AnalyticsPage() {
  return (
    <RoleGuard allow={["admin"]}>
      <AnalyticsContent />
    </RoleGuard>
  );
}
