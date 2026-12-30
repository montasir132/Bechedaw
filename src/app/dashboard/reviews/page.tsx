"use client";

/**
 * Reviews — shared route for two roles:
 * - user:  GET /getMyReviews  → edit (PATCH /updateReview) + delete
 *          (DELETE /deleteReview), both confirmed before running.
 * - admin: GET /getReviews    → all reviews with search + pagination and
 *          DELETE /adminDeleteReview.
 * The role branch is decided from the dashboard session (UX only — the API
 * enforces authorization itself).
 */

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { MessageSquare, Pencil, Star, Trash2 } from "lucide-react";
import { toast } from "@heroui/react";
import { ApiError } from "@/lib/menu-api";
import {
  adminDeleteReview,
  deleteReview,
  fetchAllReviews,
  fetchMyReviews,
  formatDate,
  updateReview,
  type PageResult,
  type Review,
} from "@/lib/marketplace-api";
import DashboardPageHeader from "@/components/dashboard/DashboardPageHeader";
import DashboardTable from "@/components/dashboard/DashboardTable";
import DashboardPagination from "@/components/dashboard/DashboardPagination";
import ConfirmDialog from "@/components/dashboard/ConfirmDialog";
import EmptyState from "@/components/dashboard/EmptyState";
import ErrorState from "@/components/dashboard/ErrorState";
import LoadingState from "@/components/dashboard/LoadingState";
import ReviewDialog, { Stars } from "@/components/dashboard/reviews/ReviewDialog";
import { RoleGuard, useDashboardSearch, useDashboardUser } from "@/components/dashboard/dashboard-user";

const PAGE_SIZE = 10;

const btnBase =
  "inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2";

/* ========================================================================== */
/*                                buyer: mine                                  */
/* ========================================================================== */

function MyReviewsContent() {
  const [reviews, setReviews] = useState<Review[] | null>(null);
  const [statusState, setStatusState] = useState<{ key: string; status: "error" | "ready" }>({ key: "", status: "ready" });
  const [errorMsg, setErrorMsg] = useState("");
  const [retry, setRetry] = useState(0);

  const [editTarget, setEditTarget] = useState<Review | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Review | null>(null);
  const [busy, setBusy] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const requestKey = String(retry);
  const sectionStatus: "loading" | "error" | "ready" =
    statusState.key === requestKey ? statusState.status : "loading";

  useEffect(() => {
    const ac = new AbortController();
    fetchMyReviews(ac.signal)
      .then((list) => {
        if (ac.signal.aborted) return;
        setReviews(list);
        setStatusState({ key: requestKey, status: "ready" });
      })
      .catch((e: unknown) => {
        if (ac.signal.aborted || (e as Error).name === "AbortError") return;
        setErrorMsg(e instanceof ApiError ? e.message : "Couldn't load your reviews.");
        setStatusState({ key: requestKey, status: "error" });
      });
    return () => ac.abort();
  }, [requestKey]);

  const load = useCallback(() => setRetry((n) => n + 1), []);

  async function saveEdit(rating: number, comment: string) {
    if (!editTarget || busy) return;
    setBusy(true);
    setEditError(null);
    try {
      await updateReview(editTarget.id, { rating, comment });
      toast.success("Review updated");
      setReviews((prev) =>
        (prev ?? []).map((r) => (r.id === editTarget.id ? { ...r, rating, comment } : r))
      );
      setEditTarget(null);
    } catch (e) {
      const message = e instanceof ApiError ? e.message : "Couldn't update your review.";
      setEditError(message);
      toast.danger("Couldn't update your review", { description: message });
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget || busy) return;
    setBusy(true);
    try {
      await deleteReview(deleteTarget.id);
      toast.success("Review deleted");
      setReviews((prev) => (prev ?? []).filter((r) => r.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch (e) {
      toast.danger("Couldn't delete your review", {
        description: e instanceof ApiError ? e.message : "Please try again.",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <DashboardPageHeader
        title="My Reviews"
        description="Ratings you left after your delivered orders. You can edit or delete them."
      />

      {sectionStatus === "loading" ? (
        <LoadingState label="Loading your reviews…" />
      ) : sectionStatus === "error" ? (
        <ErrorState title="Couldn't load your reviews" message={errorMsg} onRetry={load} />
      ) : (reviews?.length ?? 0) === 0 ? (
        <EmptyState
          icon={Star}
          title="No reviews yet"
          description="Once an order is delivered you can review it from My Orders."
          action={
            <Link
              href="/dashboard/orders"
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-bold text-white transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Go to my orders
            </Link>
          }
        />
      ) : (
        <ul className="grid gap-4 lg:grid-cols-2">
          {(reviews ?? []).map((r) => (
            <li key={r.id} className="flex flex-col rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow)]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Stars value={r.rating} />
                <span className="text-xs font-semibold text-muted-foreground">{formatDate(r.createdAt)}</span>
              </div>
              <p className="mt-3 flex-1 text-sm leading-6 text-foreground">{r.comment}</p>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                {r.listingId ? (
                  <Link
                    href={`/listing/${r.listingId}`}
                    className="text-sm font-bold text-primary transition-colors hover:text-primary-hover"
                  >
                    View listing
                  </Link>
                ) : (
                  <span />
                )}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditError(null);
                      setEditTarget(r);
                    }}
                    aria-label="Edit this review"
                    className={`${btnBase} border-border bg-card text-foreground hover:bg-muted focus-visible:outline-primary`}
                  >
                    <Pencil className="size-3.5" aria-hidden="true" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(r)}
                    aria-label="Delete this review"
                    className={`${btnBase} border-danger/40 bg-danger/5 text-danger hover:bg-danger/10 focus-visible:outline-danger`}
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" /> Delete
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <ReviewDialog
        open={editTarget !== null}
        onOpenChange={(open) => {
          if (open) return;
          setEditTarget(null);
          setEditError(null);
        }}
        title="Edit your review"
        description="Update your rating or comment."
        initialRating={editTarget?.rating ?? 0}
        initialComment={editTarget?.comment ?? ""}
        submitting={busy}
        error={editError}
        onSubmit={(rating, comment) => void saveEdit(rating, comment)}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete this review?"
        message="Your rating and comment will be removed permanently. This can't be undone."
        confirmLabel="Delete"
        destructive
        busy={busy}
        onConfirm={() => void confirmDelete()}
      />
    </>
  );
}

/* ========================================================================== */
/*                                admin: all                                   */
/* ========================================================================== */

function AdminReviewsContent() {
  const search = useDashboardSearch("Search reviews…");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [retry, setRetry] = useState(0);

  const [result, setResult] = useState<PageResult<Review> | null>(null);
  const [statusState, setStatusState] = useState<{ key: string; status: "error" | "ready" }>({ key: "", status: "ready" });
  const [errorMsg, setErrorMsg] = useState("");

  const [deleteTarget, setDeleteTarget] = useState<Review | null>(null);
  const [busy, setBusy] = useState(false);

  // Debounce the navbar search, resetting to page 1.
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const requestKey = `${debouncedSearch}|${page}|${retry}`;
  const sectionStatus: "loading" | "error" | "ready" =
    statusState.key === requestKey ? statusState.status : "loading";

  useEffect(() => {
    const ac = new AbortController();
    fetchAllReviews({ page, limit: PAGE_SIZE, search: debouncedSearch || undefined }, ac.signal)
      .then((r) => {
        if (ac.signal.aborted) return;
        setResult(r);
        setStatusState({ key: requestKey, status: "ready" });
      })
      .catch((e: unknown) => {
        if (ac.signal.aborted || (e as Error).name === "AbortError") return;
        setErrorMsg(e instanceof ApiError ? e.message : "Couldn't load reviews.");
        setStatusState({ key: requestKey, status: "error" });
      });
    return () => ac.abort();
  }, [requestKey, debouncedSearch, page]);

  const load = useCallback(() => setRetry((n) => n + 1), []);

  // The admin list endpoint has no server-side search yet, so the query also
  // filters the current page client-side (keeps the box honest while paging).
  const items = (result?.items ?? []).filter((r) => {
    if (!debouncedSearch) return true;
    const q = debouncedSearch.toLowerCase();
    return (
      (r.reviewerName ?? "").toLowerCase().includes(q) ||
      (r.sellerName ?? "").toLowerCase().includes(q) ||
      r.comment.toLowerCase().includes(q)
    );
  });

  async function confirmDelete() {
    if (!deleteTarget || busy) return;
    setBusy(true);
    try {
      await adminDeleteReview(deleteTarget.id);
      toast.success("Review deleted", { description: "Removed from the platform." });
      setDeleteTarget(null);
      load();
    } catch (e) {
      toast.danger("Couldn't delete the review", {
        description: e instanceof ApiError ? e.message : "Please try again.",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <DashboardPageHeader
        title="Reviews"
        description="Every review written on the platform. Search and moderate as needed."
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        {sectionStatus === "ready" && result ? (
          <p className="text-sm font-semibold text-muted-foreground" aria-live="polite">
            {result.total} review{result.total === 1 ? "" : "s"}
          </p>
        ) : null}
        {debouncedSearch && sectionStatus === "ready" && items.length === 0 ? (
          <p className="text-sm font-semibold text-muted-foreground">No matches on this page</p>
        ) : null}
      </div>

      {sectionStatus === "loading" ? (
        <LoadingState label="Loading reviews…" />
      ) : sectionStatus === "error" ? (
        <ErrorState title="Couldn't load reviews" message={errorMsg} onRetry={load} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={MessageSquare}
          title={debouncedSearch ? "No matching reviews" : "No reviews yet"}
          description={
            debouncedSearch
              ? "Try a different search term."
              : "Reviews appear here once buyers rate their delivered orders."
          }
        />
      ) : (
        <>
          <DashboardTable headers={["Reviewer", "Rating", "Comment", "Listing", "Date", "Actions"]} minWidth={940}>
            {items.map((r) => (
              <tr key={r.id} className="transition-colors hover:bg-muted/40">
                <td className="px-4 py-3">
                  <span className="block text-sm font-extrabold text-foreground">{r.reviewerName || "—"}</span>
                  {r.sellerName ? (
                    <span className="block text-xs text-muted-foreground">Seller: {r.sellerName}</span>
                  ) : null}
                </td>
                <td className="px-4 py-3">
                  <Stars value={r.rating} />
                </td>
                <td className="max-w-72 px-4 py-3">
                  <p className="line-clamp-3 text-sm text-foreground">{r.comment}</p>
                </td>
                <td className="px-4 py-3">
                  {r.listingId ? (
                    <Link
                      href={`/listing/${r.listingId}`}
                      className="text-sm font-bold text-primary transition-colors hover:text-primary-hover"
                    >
                      View listing
                    </Link>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </td>
                <td className="px-4 py-3 text-muted-foreground">{formatDate(r.createdAt)}</td>
                <td className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(r)}
                    aria-label={`Delete review by ${r.reviewerName || "this user"}`}
                    className={`${btnBase} border-danger/40 bg-danger/5 text-danger hover:bg-danger/10 focus-visible:outline-danger`}
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" /> Delete
                  </button>
                </td>
              </tr>
            ))}
          </DashboardTable>

          <DashboardPagination
            page={result?.page ?? page}
            totalPages={result?.totalPages ?? 1}
            total={result?.total ?? undefined}
            noun="reviews"
            onPageChange={setPage}
          />
        </>
      )}

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete this review?"
        message={`The review by ${deleteTarget?.reviewerName || "this user"} will be removed permanently. This can't be undone.`}
        confirmLabel="Delete"
        destructive
        busy={busy}
        onConfirm={() => void confirmDelete()}
      />
    </>
  );
}

/* ========================================================================== */

export default function ReviewsPage() {
  const user = useDashboardUser();
  return (
    <RoleGuard allow={["user", "admin"]}>
      {user.role === "admin" ? <AdminReviewsContent /> : <MyReviewsContent />}
    </RoleGuard>
  );
}
