"use client";

/**
 * Analytics for all three roles (Recharts + real MongoDB aggregations):
 * - admin:  GET /getMarketplaceAnalytics?days=7|30|90 — daily revenue,
 *           monthly revenue & orders, user registrations (daily + monthly),
 *           order/listing status pies, user-role pie, popular categories,
 *           website visits + listing views trends, most-viewed listings.
 * - seller: GET /getSellerAnalytics — listing funnel, monthly revenue,
 *           order-status pie, top-listings performance, free slots left.
 * - buyer:  GET /getBuyerAnalytics — spending trend, order-status pie,
 *           wishlist/reviews counts, recent purchases.
 * Frontend visibility only; every endpoint re-checks the JWT role server-side.
 */

import { useEffect, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  XAxis,
  YAxis,
} from "recharts";
import {
  ClipboardList,
  Eye,
  FileCheck2,
  Heart,
  Package,
  Star,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import { ApiError } from "@/lib/menu-api";
import {
  fetchBuyerAnalytics,
  fetchMarketplaceAnalytics,
  fetchSellerAnalytics,
  formatDate,
  formatPrice,
  type BuyerAnalytics,
  type SellerAnalytics,
} from "@/lib/marketplace-api";
import DashboardPageHeader from "@/components/dashboard/DashboardPageHeader";
import DashboardStatCard from "@/components/dashboard/DashboardStatCard";
import ErrorState from "@/components/dashboard/ErrorState";
import LoadingState from "@/components/dashboard/LoadingState";
import { RoleGuard, useDashboardUser } from "@/components/dashboard/dashboard-user";
import { ChartCard, ChartLegend, ChartTooltip, compactMoney, shortDay, shortMonth, STATUS_COLORS, AXIS_TICK, GRID_STROKE, CHART_COLORS } from "@/components/analytics/chart-kit";
import { GlidingPill } from "@/components/shared/motion-primitives";

const DAY_OPTIONS = [7, 30, 90] as const;

/* ------------------------------------------------------------------ */
/* Admin payload                                                       */
/* ------------------------------------------------------------------ */

interface AdminAnalytics {
  windowDays: number;
  revenueAllTime: number;
  revenue: { daily: { date: string; revenue: number; count: number }[]; total: number };
  registrationsDaily: { day: string; count: number }[];
  registrationsMonthly: { month: string; count: number }[];
  monthly: { month: string; revenue: number; orders: number }[];
  visits: { day: string; views: number; listingViews: number }[];
  websiteVisits: { total: number; listingViews: number; uniqueVisitors: number };
  mostViewedListings: { id: string; title: string; views: number; categoryName: string | null }[];
  listingViewsTotal: number;
  topCategories: { category: string; listings: number; sold: number; avgPrice: number }[];
  topSellers: { sellerId: string; name: string | null; revenue: number; sales: number }[];
  ordersByStatus: Record<string, number>;
  listingsByStatus: Record<string, number>;
  usersByRole: { user: number; seller: number; admin: number };
  reviews: { average: number; count: number };
  pendingApplications: number;
}

const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const rec = (v: unknown): Record<string, number> => {
  const out: Record<string, number> = {};
  if (v && typeof v === "object") for (const [k, val] of Object.entries(v as Record<string, unknown>)) out[k] = num(val);
  return out;
};

function parseAdmin(raw: Record<string, unknown>): AdminAnalytics {
  const revenue = (raw.revenue ?? {}) as { daily?: unknown; total?: unknown };
  const roles = (raw.usersByRole ?? {}) as Record<string, unknown>;
  const reviews = (raw.reviews ?? {}) as Record<string, unknown>;
  const visits = (raw.websiteVisits ?? {}) as Record<string, unknown>;
  return {
    windowDays: num(raw.windowDays) || 30,
    revenueAllTime: num(raw.revenueAllTime),
    revenue: { daily: arr<{ date: string; revenue: number; count: number }>(revenue.daily), total: num(revenue.total) },
    registrationsDaily: arr(raw.registrationsDaily),
    registrationsMonthly: arr(raw.registrationsMonthly),
    monthly: arr(raw.monthly),
    visits: arr(raw.visits),
    websiteVisits: { total: num(visits.total), listingViews: num(visits.listingViews), uniqueVisitors: num(visits.uniqueVisitors) },
    mostViewedListings: arr(raw.mostViewedListings),
    listingViewsTotal: num(raw.listingViewsTotal),
    topCategories: arr(raw.topCategories).length ? arr(raw.topCategories) : arr(raw.popularCategories),
    topSellers: arr(raw.topSellers),
    ordersByStatus: rec(raw.ordersByStatus),
    listingsByStatus: rec(raw.listingsByStatus),
    usersByRole: { user: num(roles.user), seller: num(roles.seller), admin: num(roles.admin) },
    reviews: { average: num(reviews.average), count: num(reviews.count) },
    pendingApplications: num(raw.pendingApplications),
  };
}

const sumMap = (m: Record<string, number>) => Object.values(m).reduce((s, n) => s + n, 0);
const pieData = (m: Record<string, number>) =>
  Object.entries(m)
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([name, value]) => ({ name, value }));

function StatusPie({ data, total }: { data: Record<string, number>; total: number }) {
  const items = pieData(data);
  if (total === 0 || items.length === 0) return null;
  return (
    <>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={items} dataKey="value" nameKey="name" innerRadius={55} outerRadius={88} paddingAngle={2} strokeWidth={2} stroke="#fff">
            {items.map((it) => (
              <Cell key={it.name} fill={STATUS_COLORS[it.name.toLowerCase()] ?? CHART_COLORS.slate} />
            ))}
          </Pie>
          <ChartTooltip />
          <Legend formatter={(v: string) => <span className="capitalize">{v}</span>} wrapperStyle={{ fontSize: 12, color: "var(--foreground)" }} />
        </PieChart>
      </ResponsiveContainer>
      <ChartLegend items={items.map((it) => ({ label: it.name, value: it.value, color: STATUS_COLORS[it.name.toLowerCase()] ?? CHART_COLORS.slate }))} />
    </>
  );
}

function AdminAnalyticsView() {
  const [days, setDays] = useState<number>(30);
  const [data, setData] = useState<AdminAnalytics | null>(null);
  const [state, setState] = useState<{ key: string; status: "error" | "ready" }>({ key: "", status: "ready" });
  const [errorMsg, setErrorMsg] = useState("");
  const [retry, setRetry] = useState(0);

  const requestKey = `${days}|${retry}`;
  const status: "loading" | "error" | "ready" = state.key === requestKey ? state.status : "loading";

  useEffect(() => {
    const ac = new AbortController();
    fetchMarketplaceAnalytics(days, ac.signal)
      .then((raw) => {
        if (ac.signal.aborted) return;
        setData(parseAdmin(raw));
        setState({ key: requestKey, status: "ready" });
      })
      .catch((e: unknown) => {
        if (ac.signal.aborted || (e as Error).name === "AbortError") return;
        setErrorMsg(e instanceof ApiError ? e.message : "Couldn't load analytics.");
        setState({ key: requestKey, status: "error" });
      });
    return () => ac.abort();
  }, [requestKey, days]);

  const totalOrders = data ? sumMap(data.ordersByStatus) : 0;
  const totalListings = data ? sumMap(data.listingsByStatus) : 0;
  const totalUsers = data ? data.usersByRole.user + data.usersByRole.seller + data.usersByRole.admin : 0;
  const completed = (data?.ordersByStatus.delivered ?? 0) + (data?.ordersByStatus.completed ?? 0);
  const sellerMonthly = (data?.monthly ?? []).map((m) => ({ month: shortMonth(m.month), revenue: m.revenue, orders: m.orders }));
  const regDaily = (data?.registrationsDaily ?? []).map((r) => ({ day: shortDay(r.day), count: r.count }));
  const regMonthly = (data?.registrationsMonthly ?? []).map((r) => ({ month: shortMonth(r.month), count: r.count }));
  const visits = (data?.visits ?? []).map((v) => ({ day: shortDay(v.day), views: v.views, listingViews: v.listingViews }));

  return (
    <>
      <DashboardPageHeader
        title="Analytics"
        description="Platform-wide revenue, orders, listings, community and traffic — computed live from MongoDB."
        action={
          <div className="inline-flex items-center gap-1 rounded-xl border border-border bg-card p-1" role="group" aria-label="Select time window">
            {DAY_OPTIONS.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDays(d)}
                aria-pressed={days === d}
                className={`relative h-9 rounded-lg px-3 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                  days === d ? "text-white" : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                {days === d ? <GlidingPill id="analytics-day-pill" /> : null}
                <span className="relative z-10">{d}d</span>
              </button>
            ))}
          </div>
        }
      />

      {status === "loading" ? (
        <LoadingState label="Loading analytics…" />
      ) : status === "error" || !data ? (
        <ErrorState title="Couldn't load analytics" message={errorMsg} onRetry={() => setRetry((n) => n + 1)} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <DashboardStatCard label="Revenue (all time)" value={formatPrice(data.revenueAllTime)} icon={Wallet} tone="success" index={0} hint={`${formatPrice(data.revenue.total)} in the last ${days} days`} />
            <DashboardStatCard label="Registered Users" value={totalUsers} icon={Users} tone="primary" index={1} hint={`${data.usersByRole.user} buyers · ${data.usersByRole.seller} sellers · ${data.usersByRole.admin} admins`} />
            <DashboardStatCard label="Total Listings" value={totalListings} icon={Package} tone="secondary" index={2} hint={`${data.listingsByStatus.approved ?? 0} approved · ${data.listingsByStatus.pending ?? 0} pending · ${data.listingsByStatus.rejected ?? 0} rejected`} />
            <DashboardStatCard label={`Orders (${days}d window total)`} value={totalOrders} icon={ClipboardList} tone="primary" index={3} hint={`${completed} delivered · ${data.ordersByStatus.pending ?? 0} pending · ${data.ordersByStatus.cancelled ?? 0} cancelled`} />
            <DashboardStatCard label="Website Visits" value={data.websiteVisits.total} icon={Eye} tone="secondary" index={4} hint={`${data.websiteVisits.uniqueVisitors} unique visitors · ${data.websiteVisits.listingViews} listing views`} />
            <DashboardStatCard label="Pending Applications" value={data.pendingApplications} icon={FileCheck2} tone={data.pendingApplications > 0 ? "warning" : "muted"} index={5} hint={`${data.reviews.average}/5 from ${data.reviews.count} reviews`} />
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            {/* 1. User growth (daily registrations) */}
            <ChartCard title="User Growth" subtitle={`New registrations per day — last ${days} days`} empty={regDaily.every((r) => r.count === 0)} emptyText="No new registrations in this window yet.">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={regDaily} margin={{ top: 6, right: 12, left: -18, bottom: 0 }}>
                  <CartesianGrid stroke={GRID_STROKE} strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="day" tick={AXIS_TICK} axisLine={false} tickLine={false} minTickGap={28} />
                  <YAxis tick={AXIS_TICK} axisLine={false} tickLine={false} allowDecimals={false} />
                  <ChartTooltip format={(n) => `${n} new user${n === 1 ? "" : "s"}`} labelFormat={(l) => l} />
                  <Line type="monotone" dataKey="count" name="Registrations" stroke={CHART_COLORS.primary} strokeWidth={2.5} dot={false} activeDot={{ r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            </ChartCard>

            {/* Registrations monthly */}
            <ChartCard title="Registrations by Month" subtitle="New accounts per month — last 12 months" empty={regMonthly.every((r) => r.count === 0)} emptyText="No registrations in the last 12 months.">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={regMonthly} margin={{ top: 6, right: 12, left: -18, bottom: 0 }}>
                  <CartesianGrid stroke={GRID_STROKE} strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="month" tick={AXIS_TICK} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={20} />
                  <YAxis tick={AXIS_TICK} axisLine={false} tickLine={false} allowDecimals={false} />
                  <ChartTooltip format={(n) => `${n} new user${n === 1 ? "" : "s"}`} labelFormat={(l) => l} />
                  <Bar dataKey="count" name="Registrations" fill={CHART_COLORS.teal} radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>

            {/* 2. Monthly revenue */}
            <ChartCard title="Monthly Revenue" subtitle="Paid revenue per month — last 12 months" badge={<span className="rounded-full bg-success/10 px-2.5 py-1 text-xs font-extrabold text-success">{formatPrice(data.revenueAllTime)} all time</span>} empty={sellerMonthly.every((m) => m.revenue === 0)} emptyText="No paid revenue in the last 12 months yet.">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={sellerMonthly} margin={{ top: 6, right: 12, left: -6, bottom: 0 }}>
                  <defs>
                    <linearGradient id="adminRev" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={CHART_COLORS.primary} stopOpacity={0.35} />
                      <stop offset="100%" stopColor={CHART_COLORS.primary} stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke={GRID_STROKE} strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="month" tick={AXIS_TICK} axisLine={false} tickLine={false} minTickGap={20} />
                  <YAxis tick={AXIS_TICK} tickFormatter={compactMoney} axisLine={false} tickLine={false} />
                  <ChartTooltip money labelFormat={(l) => l} />
                  <Area type="monotone" dataKey="revenue" name="Revenue" stroke={CHART_COLORS.primary} strokeWidth={2.5} fill="url(#adminRev)" />
                </AreaChart>
              </ResponsiveContainer>
            </ChartCard>

            {/* 6. Monthly orders */}
            <ChartCard title="Monthly Orders" subtitle="Marketplace orders placed per month — last 12 months" empty={sellerMonthly.every((m) => m.orders === 0)} emptyText="No orders in the last 12 months yet.">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={sellerMonthly} margin={{ top: 6, right: 12, left: -18, bottom: 0 }}>
                  <CartesianGrid stroke={GRID_STROKE} strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="month" tick={AXIS_TICK} axisLine={false} tickLine={false} minTickGap={20} />
                  <YAxis tick={AXIS_TICK} axisLine={false} tickLine={false} allowDecimals={false} />
                  <ChartTooltip labelFormat={(l) => l} />
                  <Bar dataKey="orders" name="Orders" fill={CHART_COLORS.secondary} radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>

            {/* Daily revenue window */}
            <ChartCard title="Daily Revenue" subtitle={`Paid revenue per day — last ${days} days`} badge={<span className="text-xs font-extrabold text-foreground">{formatPrice(data.revenue.total)}</span>} empty={data.revenue.daily.length === 0} emptyText="No paid orders in this window.">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.revenue.daily.map((d) => ({ day: shortDay(d.date), revenue: d.revenue }))} margin={{ top: 6, right: 12, left: -6, bottom: 0 }}>
                  <CartesianGrid stroke={GRID_STROKE} strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="day" tick={AXIS_TICK} axisLine={false} tickLine={false} minTickGap={32} />
                  <YAxis tick={AXIS_TICK} tickFormatter={compactMoney} axisLine={false} tickLine={false} />
                  <ChartTooltip money labelFormat={(l) => l} />
                  <Area type="monotone" dataKey="revenue" name="Revenue" stroke={CHART_COLORS.success} strokeWidth={2.5} fill={CHART_COLORS.success} fillOpacity={0.14} />
                </AreaChart>
              </ResponsiveContainer>
            </ChartCard>

            {/* 8 + 9. Website visits + listing views trend */}
            <ChartCard title="Website Visits & Listing Views" subtitle={`Daily page views and listing views — last ${days} days`} badge={<span className="rounded-full bg-pink-light px-2.5 py-1 text-xs font-extrabold text-primary">{data.websiteVisits.uniqueVisitors} unique visitors</span>} empty={visits.every((v) => v.views === 0 && v.listingViews === 0)} emptyText="No tracked page views yet — views are counted (once per visitor per path per 30 min) on public pages.">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={visits} margin={{ top: 6, right: 12, left: -18, bottom: 0 }}>
                  <CartesianGrid stroke={GRID_STROKE} strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="day" tick={AXIS_TICK} axisLine={false} tickLine={false} minTickGap={28} />
                  <YAxis tick={AXIS_TICK} axisLine={false} tickLine={false} allowDecimals={false} />
                  <ChartTooltip labelFormat={(l) => l} />
                  <Legend wrapperStyle={{ fontSize: 12, color: "var(--foreground)" }} />
                  <Line type="monotone" dataKey="views" name="Page views" stroke={CHART_COLORS.primary} strokeWidth={2.5} dot={false} />
                  <Line type="monotone" dataKey="listingViews" name="Listing views" stroke={CHART_COLORS.secondary} strokeWidth={2.5} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </ChartCard>

            {/* 3. Order status pie */}
            <ChartCard title="Order Status" subtitle="All marketplace orders by fulfilment status" empty={totalOrders === 0} emptyText="No orders yet.">
              <StatusPie data={data.ordersByStatus} total={totalOrders} />
            </ChartCard>

            {/* 4. User role pie */}
            <ChartCard title="Users by Role" subtitle="Buyers, sellers and admins" empty={totalUsers === 0} emptyText="No users yet.">
              <StatusPie data={data.usersByRole} total={totalUsers} />
            </ChartCard>

            {/* 5. Listing status */}
            <ChartCard title="Listing Status" subtitle="All listings by moderation status" empty={totalListings === 0} emptyText="No listings yet.">
              <StatusPie data={data.listingsByStatus} total={totalListings} />
            </ChartCard>

            {/* 7. Popular categories */}
            <ChartCard title="Popular Categories" subtitle="Approved/sold listings and sales per category" empty={data.topCategories.length === 0} emptyText="No approved listings yet.">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.topCategories} layout="vertical" margin={{ top: 4, right: 16, left: 12, bottom: 0 }}>
                  <CartesianGrid stroke={GRID_STROKE} strokeDasharray="3 3" horizontal={false} />
                  <XAxis type="number" tick={AXIS_TICK} axisLine={false} tickLine={false} allowDecimals={false} />
                  <YAxis type="category" dataKey="category" tick={{ ...AXIS_TICK, fill: "var(--foreground)" }} axisLine={false} tickLine={false} width={96} />
                  <ChartTooltip labelFormat={(l) => l} />
                  <Legend wrapperStyle={{ fontSize: 12, color: "var(--foreground)" }} />
                  <Bar dataKey="listings" name="Listings" fill={CHART_COLORS.primary} radius={[0, 6, 6, 0]} stackId="a" />
                  <Bar dataKey="sold" name="Sold" fill={CHART_COLORS.secondary} radius={[0, 6, 6, 0]} stackId="a" />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>

            {/* Most viewed listings */}
            <ChartCard title="Most Viewed Listings" subtitle={`All-time listing views: ${data.listingViewsTotal.toLocaleString("en-US")}`} empty={data.mostViewedListings.length === 0} emptyText="No listing views recorded yet.">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.mostViewedListings.slice(0, 8)} layout="vertical" margin={{ top: 4, right: 16, left: 12, bottom: 0 }}>
                  <CartesianGrid stroke={GRID_STROKE} strokeDasharray="3 3" horizontal={false} />
                  <XAxis type="number" tick={AXIS_TICK} axisLine={false} tickLine={false} allowDecimals={false} />
                  <YAxis type="category" dataKey="title" tick={{ ...AXIS_TICK, fill: "var(--foreground)" }} axisLine={false} tickLine={false} width={110} tickFormatter={(v: string) => (v.length > 18 ? `${v.slice(0, 18)}…` : v)} />
                  <ChartTooltip format={(n) => `${n.toLocaleString("en-US")} views`} labelFormat={(l) => l} />
                  <Bar dataKey="views" name="Views" fill={CHART_COLORS.violet} radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>

            {/* Top sellers table */}
            <section className="rounded-2xl border border-border bg-card p-5 lg:col-span-2">
              <div className="mb-3 flex items-center gap-2">
                <h2 className="text-sm font-extrabold text-foreground">Top Sellers by Revenue</h2>
                <TrendingUp className="size-4 text-success" aria-hidden="true" />
              </div>
              {data.topSellers.length === 0 ? (
                <p className="text-sm text-muted-foreground">No paid sales yet.</p>
              ) : (
                <div className="overflow-x-auto">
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
                          <td className="py-2 pr-3 font-bold text-foreground">{s.name ?? "Unknown seller"}</td>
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

/* ------------------------------------------------------------------ */
/* Seller analytics                                                    */
/* ------------------------------------------------------------------ */

function SellerAnalyticsView() {
  const [data, setData] = useState<SellerAnalytics | null>(null);
  const [state, setState] = useState<{ key: string; status: "error" | "ready" }>({ key: "", status: "ready" });
  const [errorMsg, setErrorMsg] = useState("");
  const [retry, setRetry] = useState(0);
  const requestKey = String(retry);
  const status: "loading" | "error" | "ready" = state.key === requestKey ? state.status : "loading";

  useEffect(() => {
    const ac = new AbortController();
    fetchSellerAnalytics(ac.signal)
      .then((d) => {
        if (ac.signal.aborted) return;
        setData(d);
        setState({ key: requestKey, status: "ready" });
      })
      .catch((e: unknown) => {
        if (ac.signal.aborted || (e as Error).name === "AbortError") return;
        setErrorMsg(e instanceof ApiError ? e.message : "Couldn't load your analytics.");
        setState({ key: requestKey, status: "error" });
      });
    return () => ac.abort();
  }, [requestKey]);

  const monthly = (data?.monthlyRevenue ?? []).map((m) => ({ month: shortMonth(m.month), revenue: m.revenue }));
  const totalOrders = data ? sumMap(data.orderStatusCounts) : 0;
  const { total: _t, ...listingStatus } = data?.statusCounts ?? { total: 0 };

  return (
    <>
      <DashboardPageHeader title="Seller Analytics" description="Your listings, sales and revenue — updated live from your orders and payments." />
      {status === "loading" ? (
        <LoadingState label="Loading your analytics…" />
      ) : status === "error" || !data ? (
        <ErrorState title="Couldn't load your analytics" message={errorMsg} onRetry={() => setRetry((n) => n + 1)} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <DashboardStatCard label="Total Revenue" value={formatPrice(data.revenue)} icon={Wallet} tone="success" index={0} hint={`${data.totalSales} paid sale${data.totalSales === 1 ? "" : "s"}`} />
            <DashboardStatCard label="Total Listings" value={data.totalListings} icon={Package} tone="secondary" index={1} hint={data.freeSlots.premium ? "Premium — unlimited listings" : `${data.freeSlots.remaining ?? 0} of ${data.freeSlots.limit} free listings left`} />
            <DashboardStatCard label="Active Listings" value={data.activeListings} icon={TrendingUp} tone="primary" index={2} hint={`${data.pendingListings} pending review`} />
            <DashboardStatCard label="Sold Listings" value={data.soldListings} icon={ClipboardList} tone="primary" index={3} hint={`${data.rejectedListings} rejected · ${data.inactiveListings} inactive`} />
            <DashboardStatCard label="Total Orders" value={totalOrders} icon={ClipboardList} tone="secondary" index={4} hint={`${data.orderStatusCounts.delivered ?? 0} delivered`} />
            <DashboardStatCard label="Free Slots" value={data.freeSlots.premium ? "∞" : `${data.freeSlots.used}/${data.freeSlots.limit}`} icon={Star} tone="warning" index={5} hint={data.freeSlots.premium ? "Premium plan" : `${data.freeSlots.remaining ?? 0} remaining`} />
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <ChartCard title="Monthly Revenue" subtitle="Paid revenue per month — last 12 months" empty={monthly.every((m) => m.revenue === 0)} emptyText="No paid sales in the last 12 months yet.">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={monthly} margin={{ top: 6, right: 12, left: -6, bottom: 0 }}>
                  <CartesianGrid stroke={GRID_STROKE} strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="month" tick={AXIS_TICK} axisLine={false} tickLine={false} minTickGap={20} />
                  <YAxis tick={AXIS_TICK} tickFormatter={compactMoney} axisLine={false} tickLine={false} />
                  <ChartTooltip money labelFormat={(l) => l} />
                  <Area type="monotone" dataKey="revenue" name="Revenue" stroke={CHART_COLORS.primary} strokeWidth={2.5} fill={CHART_COLORS.primary} fillOpacity={0.14} />
                </AreaChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard title="Your Orders by Status" subtitle="Fulfilment progress across your sales" empty={totalOrders === 0} emptyText="No orders for your listings yet.">
              <StatusPie data={data.orderStatusCounts} total={totalOrders} />
            </ChartCard>

            <ChartCard title="Your Listings by Status" subtitle="Approved, pending, sold, rejected and inactive" empty={data.totalListings === 0} emptyText="You haven't published any listings yet.">
              <StatusPie data={listingStatus} total={data.totalListings} />
            </ChartCard>

            <section className="rounded-2xl border border-border bg-card p-5">
              <h2 className="mb-3 text-sm font-extrabold text-foreground">Top Listings by Views</h2>
              {data.topListings.length === 0 ? (
                <p className="text-sm text-muted-foreground">No listings yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-border">
                        <th scope="col" className="py-2 pr-3 text-[11px] font-extrabold uppercase tracking-wider text-muted-foreground">Listing</th>
                        <th scope="col" className="py-2 pr-3 text-right text-[11px] font-extrabold uppercase tracking-wider text-muted-foreground">Views</th>
                        <th scope="col" className="py-2 pr-3 text-right text-[11px] font-extrabold uppercase tracking-wider text-muted-foreground">Orders</th>
                        <th scope="col" className="py-2 text-right text-[11px] font-extrabold uppercase tracking-wider text-muted-foreground">Revenue</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {data.topListings.map((l) => (
                        <tr key={l.id}>
                          <td className="max-w-44 truncate py-2 pr-3 font-bold text-foreground">{l.title}</td>
                          <td className="py-2 pr-3 text-right font-semibold text-muted-foreground">{l.views.toLocaleString("en-US")}</td>
                          <td className="py-2 pr-3 text-right font-semibold text-muted-foreground">{l.orders}</td>
                          <td className="py-2 text-right font-extrabold text-foreground">{formatPrice(l.revenue)}</td>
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

/* ------------------------------------------------------------------ */
/* Buyer analytics                                                     */
/* ------------------------------------------------------------------ */

function BuyerAnalyticsView() {
  const [data, setData] = useState<BuyerAnalytics | null>(null);
  const [state, setState] = useState<{ key: string; status: "error" | "ready" }>({ key: "", status: "ready" });
  const [errorMsg, setErrorMsg] = useState("");
  const [retry, setRetry] = useState(0);
  const requestKey = String(retry);
  const status: "loading" | "error" | "ready" = state.key === requestKey ? state.status : "loading";

  useEffect(() => {
    const ac = new AbortController();
    fetchBuyerAnalytics(ac.signal)
      .then((d) => {
        if (ac.signal.aborted) return;
        setData(d);
        setState({ key: requestKey, status: "ready" });
      })
      .catch((e: unknown) => {
        if (ac.signal.aborted || (e as Error).name === "AbortError") return;
        setErrorMsg(e instanceof ApiError ? e.message : "Couldn't load your analytics.");
        setState({ key: requestKey, status: "error" });
      });
    return () => ac.abort();
  }, [requestKey]);

  const monthly = (data?.monthlySpending ?? []).map((m) => ({ month: shortMonth(m.month), amount: m.amount }));
  const totalOrders = data?.totalOrders ?? 0;

  return (
    <>
      <DashboardPageHeader title="My Analytics" description="Your orders, spending and wishlist activity at a glance." />
      {status === "loading" ? (
        <LoadingState label="Loading your analytics…" />
      ) : status === "error" || !data ? (
        <ErrorState title="Couldn't load your analytics" message={errorMsg} onRetry={() => setRetry((n) => n + 1)} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <DashboardStatCard label="Total Orders" value={data.totalOrders} icon={ClipboardList} tone="primary" index={0} hint={`${data.orderStatusCounts.delivered ?? 0} delivered`} />
            <DashboardStatCard label="Total Spent" value={formatPrice(data.totalSpent)} icon={Wallet} tone="success" index={1} hint="Paid orders, all time" />
            <DashboardStatCard label="Wishlist Items" value={data.wishlistCount} icon={Heart} tone="danger" index={2} hint="Saved listings" />
            <DashboardStatCard label="Reviews Written" value={data.reviewsWritten} icon={Star} tone="warning" index={3} hint="Product + seller reviews" />
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <ChartCard title="Monthly Spending" subtitle="What you paid each month — last 12 months" empty={monthly.every((m) => m.amount === 0)} emptyText="No spending in the last 12 months yet.">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={monthly} margin={{ top: 6, right: 12, left: -6, bottom: 0 }}>
                  <CartesianGrid stroke={GRID_STROKE} strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="month" tick={AXIS_TICK} axisLine={false} tickLine={false} minTickGap={20} />
                  <YAxis tick={AXIS_TICK} tickFormatter={compactMoney} axisLine={false} tickLine={false} />
                  <ChartTooltip money labelFormat={(l) => l} />
                  <Area type="monotone" dataKey="amount" name="Spent" stroke={CHART_COLORS.violet} strokeWidth={2.5} fill={CHART_COLORS.violet} fillOpacity={0.14} />
                </AreaChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard title="Your Orders by Status" subtitle="Where your purchases are in fulfilment" empty={totalOrders === 0} emptyText="You haven't placed any orders yet.">
              <StatusPie data={data.orderStatusCounts} total={totalOrders} />
            </ChartCard>

            <section className="rounded-2xl border border-border bg-card p-5 lg:col-span-2">
              <h2 className="mb-3 text-sm font-extrabold text-foreground">Recent Purchases</h2>
              {data.recentPurchases.length === 0 ? (
                <p className="text-sm text-muted-foreground">No purchases yet — browse the marketplace to find something you like.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-border">
                        <th scope="col" className="py-2 pr-3 text-[11px] font-extrabold uppercase tracking-wider text-muted-foreground">Item</th>
                        <th scope="col" className="py-2 pr-3 text-right text-[11px] font-extrabold uppercase tracking-wider text-muted-foreground">Amount</th>
                        <th scope="col" className="py-2 pr-3 text-[11px] font-extrabold uppercase tracking-wider text-muted-foreground">Status</th>
                        <th scope="col" className="py-2 text-right text-[11px] font-extrabold uppercase tracking-wider text-muted-foreground">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {data.recentPurchases.map((p, i) => (
                        <tr key={`${p.listingTitle}-${i}`}>
                          <td className="max-w-56 truncate py-2 pr-3 font-bold text-foreground">{p.listingTitle || "Purchase"}</td>
                          <td className="py-2 pr-3 text-right font-extrabold text-foreground">{formatPrice(p.amount)}</td>
                          <td className="py-2 pr-3"><span className="capitalize font-semibold text-muted-foreground">{p.status}</span></td>
                          <td className="py-2 text-right text-muted-foreground">{formatDate(p.createdAt)}</td>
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

/* ------------------------------------------------------------------ */

function AnalyticsContent() {
  const user = useDashboardUser();
  if (user.role === "seller") return <SellerAnalyticsView />;
  if (user.role === "user") return <BuyerAnalyticsView />;
  return <AdminAnalyticsView />;
}

export default function AnalyticsPage() {
  return (
    <RoleGuard allow={["user", "seller", "admin"]}>
      <AnalyticsContent />
    </RoleGuard>
  );
}
