"use client";

/**
 * Admin "Feedback": website feedback submissions (the star-rating popup)
 * with aggregate stats (count, average, 1-5 distribution) and a paginated
 * table. GET /getWebsiteFeedback?minRating=&page=&limit= — admin only.
 */

import { useCallback, useEffect, useState } from "react";
import { MessageSquareHeart, RefreshCw, Star } from "lucide-react";
import { ApiError } from "@/lib/menu-api";
import {
  fetchWebsiteFeedback,
  formatDate,
  type PageResult,
  type WebsiteFeedback,
  type WebsiteFeedbackStats,
} from "@/lib/marketplace-api";
import DashboardPageHeader from "@/components/dashboard/DashboardPageHeader";
import DashboardTable from "@/components/dashboard/DashboardTable";
import EmptyState from "@/components/dashboard/EmptyState";
import ErrorState from "@/components/dashboard/ErrorState";
import LoadingState from "@/components/dashboard/LoadingState";
import { RoleGuard } from "@/components/dashboard/dashboard-user";

const PAGE_SIZE = 20;
const MIN_RATINGS = [
  { value: "", label: "All ratings" },
  { value: "5", label: "5 stars only" },
  { value: "4", label: "4 stars & up" },
  { value: "3", label: "3 stars & up" },
  { value: "2", label: "2 stars & up" },
  { value: "1", label: "1 star & up" },
];

const btn =
  "inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-bold text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50";

function StarRow({ value }: { value: number }) {
  const rounded = Math.round(value);
  return (
    <span className="inline-flex items-center gap-0.5" role="img" aria-label={`Rated ${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          className={`size-4 ${i <= rounded ? "fill-secondary text-secondary" : "text-muted-foreground/40"}`}
          aria-hidden="true"
        />
      ))}
    </span>
  );
}

function FeedbackContent() {
  const [minRating, setMinRating] = useState("");
  const [page, setPage] = useState(1);
  const [retry, setRetry] = useState(0);
  const [data, setData] = useState<(PageResult<WebsiteFeedback> & { stats: WebsiteFeedbackStats }) | null>(null);
  const [state, setState] = useState<{ key: string; status: "error" | "ready" }>({ key: "", status: "ready" });
  const [errorMsg, setErrorMsg] = useState("");

  const requestKey = `${minRating}|${page}|${retry}`;
  const status: "loading" | "error" | "ready" = state.key === requestKey ? state.status : "loading";

  useEffect(() => {
    const ac = new AbortController();
    fetchWebsiteFeedback({ minRating: minRating || undefined, page, limit: PAGE_SIZE }, ac.signal)
      .then((res) => {
        if (ac.signal.aborted) return;
        setData(res);
        setState({ key: requestKey, status: "ready" });
      })
      .catch((e: unknown) => {
        if (ac.signal.aborted || (e as Error).name === "AbortError") return;
        setErrorMsg(e instanceof ApiError ? e.message : "Couldn't load website feedback.");
        setState({ key: requestKey, status: "error" });
      });
    return () => ac.abort();
  }, [requestKey, minRating, page]);

  const load = useCallback(() => setRetry((n) => n + 1), []);

  const stats = data?.stats;
  const totalForDist = Math.max(
    1,
    stats ? Object.values(stats.distribution).reduce((a, b) => a + b, 0) : 1
  );
  const items = data?.items ?? [];
  const totalPages = data?.totalPages ?? 1;

  return (
    <>
      <DashboardPageHeader
        title="Website Feedback"
        description="Star ratings and comments about the site itself, collected from the feedback popup shown to signed-in users."
        action={
          <button type="button" onClick={load} className={btn}>
            <RefreshCw className="size-3.5" aria-hidden="true" /> Refresh
          </button>
        }
      />

      {/* Stats */}
      <div className="mb-5 grid gap-4 lg:grid-cols-[260px_1fr]">
        <div className="rounded-2xl border border-border bg-card p-5">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-muted-foreground">Average rating</p>
          <div className="mt-2 flex items-end gap-2">
            <span className="text-4xl font-extrabold tabular-nums text-foreground">
              {stats ? stats.average.toFixed(1) : "—"}
            </span>
            <span className="pb-1 text-sm text-muted-foreground">/ 5</span>
          </div>
          <div className="mt-2">
            <StarRow value={stats?.average ?? 0} />
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            {stats?.count ?? 0} feedback submission{stats?.count === 1 ? "" : "s"}
            {minRating ? ` (filtered: ${minRating}+ stars)` : ""}
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-muted-foreground">Rating distribution</p>
          <div className="mt-3 space-y-2">
            {([5, 4, 3, 2, 1] as const).map((n) => {
              const count = stats?.distribution[String(n) as "1" | "2" | "3" | "4" | "5"] ?? 0;
              const pct = Math.round((count / totalForDist) * 100);
              return (
                <div key={n} className="flex items-center gap-3 text-xs font-bold">
                  <span className="w-10 shrink-0 text-muted-foreground">{n} star{n === 1 ? "" : "s"}</span>
                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-linear-to-r from-primary to-secondary transition-[width] duration-500"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="w-14 shrink-0 text-right tabular-nums text-foreground">{count}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="mb-4 flex flex-wrap items-center gap-2" role="group" aria-label="Filter feedback by rating">
        {MIN_RATINGS.map((f) => (
          <button
            key={f.value || "all"}
            type="button"
            aria-pressed={minRating === f.value}
            onClick={() => {
              setMinRating(f.value);
              setPage(1);
            }}
            className={`inline-flex h-9 items-center rounded-full border px-3.5 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
              minRating === f.value
                ? "border-primary bg-primary text-white"
                : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {status === "loading" ? (
        <LoadingState label="Loading website feedback…" />
      ) : status === "error" ? (
        <ErrorState title="Couldn't load website feedback" message={errorMsg} onRetry={load} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={MessageSquareHeart}
          title={minRating ? "No feedback matches this filter" : "No website feedback yet"}
          description="When signed-in users rate the site from the feedback popup, their responses appear here."
          action={
            minRating ? (
              <button type="button" onClick={() => { setMinRating(""); setPage(1); }} className={btn}>
                Clear filter
              </button>
            ) : undefined
          }
        />
      ) : (
        <>
          <DashboardTable headers={["User", "Rating", "Comment", "Context", "Submitted"]} minWidth={780}>
            {items.map((row) => (
              <tr key={row.id} className="transition-colors hover:bg-muted/40">
                <td className="px-4 py-3 text-sm font-extrabold text-foreground">{row.userName || "Bechedaw user"}</td>
                <td className="px-4 py-3">
                  <StarRow value={row.rating} />
                  <span className="ml-1 text-xs font-bold text-muted-foreground">{row.rating}/5</span>
                </td>
                <td className="max-w-md px-4 py-3 text-sm leading-6 text-muted-foreground">
                  {row.comment ? (
                    <span className="whitespace-pre-line break-words">{row.comment}</span>
                  ) : (
                    <span className="italic text-muted-foreground/70">No comment</span>
                  )}
                </td>
                <td className="px-4 py-3 text-xs text-muted-foreground">{row.context || "—"}</td>
                <td className="px-4 py-3 text-sm text-muted-foreground">{row.createdAt ? formatDate(row.createdAt) : "—"}</td>
              </tr>
            ))}
          </DashboardTable>

          {totalPages > 1 ? (
            <div className="mt-4 flex items-center justify-between text-sm">
              <span className="text-muted-foreground">
                Page {data?.page ?? page} of {totalPages} · {data?.total ?? 0} submissions
              </span>
              <div className="flex gap-2">
                <button type="button" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} className={btn}>
                  Previous
                </button>
                <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))} className={btn}>
                  Next
                </button>
              </div>
            </div>
          ) : null}
        </>
      )}
    </>
  );
}

export default function WebsiteFeedbackAdminPage() {
  return (
    <RoleGuard allow={["admin"]}>
      <FeedbackContent />
    </RoleGuard>
  );
}
