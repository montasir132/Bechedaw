"use client";

/**
 * Admin "Listing Moderation": GET /getAllListings (status + search filters,
 * pagination) plus PATCH /reviewListing/:id (approve/reject with an optional
 * note), PATCH /updateListingStatus/:id (status + featured) and DELETE
 * /adminDeleteListing/:id. Every mutation only changes the table after the
 * server confirms, and the reject note is surfaced as `reviewMessage`.
 */

import { useCallback, useEffect, useState } from "react";
import { Ban, Check, Package, Search, Star, Trash2 } from "lucide-react";
import { toast } from "@heroui/react";
import { ApiError } from "@/lib/menu-api";
import { adminDeleteListing, formatDate, formatPrice, updateListingStatus, type ListingStatus } from "@/lib/marketplace-api";
import {
  decideListing,
  fetchModerationListings,
  type ModerationListing,
} from "@/components/dashboard/admin/admin-api";
import DashboardPageHeader from "@/components/dashboard/DashboardPageHeader";
import DashboardTable from "@/components/dashboard/DashboardTable";
import DashboardPagination from "@/components/dashboard/DashboardPagination";
import StatusBadge from "@/components/dashboard/StatusBadge";
import ConfirmDialog from "@/components/dashboard/ConfirmDialog";
import MessageDialog from "@/components/dashboard/admin/MessageDialog";
import EmptyState from "@/components/dashboard/EmptyState";
import ErrorState from "@/components/dashboard/ErrorState";
import LoadingState from "@/components/dashboard/LoadingState";
import { RoleGuard, useDashboardSearch } from "@/components/dashboard/dashboard-user";

const PAGE_SIZE = 10;

const STATUS_OPTIONS: { value: "" | ListingStatus; label: string }[] = [
  { value: "", label: "All statuses" },
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
  { value: "inactive", label: "Inactive" },
  { value: "sold", label: "Sold" },
];

const ROW_STATUSES: ListingStatus[] = ["pending", "approved", "rejected", "inactive", "sold"];

const selectClass =
  "h-10 rounded-xl border border-border bg-card px-3 text-sm font-semibold text-foreground outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/15";

function ModerationContent() {
  const search = useDashboardSearch("Search listings…");

  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [filters, setFilters] = useState<{ status: "" | ListingStatus; page: number }>({ status: "", page: 1 });
  const [retry, setRetry] = useState(0);

  // Debounce the navbar search, resetting to page 1 (async callback only).
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      setFilters((f) => ({ ...f, page: 1 }));
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const [items, setItems] = useState<ModerationListing[]>([]);
  const [meta, setMeta] = useState<{ total: number | null; totalPages: number | null }>({ total: null, totalPages: null });
  const [statusState, setStatusState] = useState<{ key: string; status: "error" | "ready" }>({ key: "", status: "ready" });
  const [errorMsg, setErrorMsg] = useState("");

  const requestKey = `${debouncedSearch}|${filters.status}|${filters.page}|${retry}`;
  const sectionStatus: "loading" | "error" | "ready" =
    statusState.key === requestKey ? statusState.status : "loading";

  useEffect(() => {
    const ac = new AbortController();
    fetchModerationListings(
      {
        status: filters.status || undefined,
        search: debouncedSearch || undefined,
        page: filters.page,
        limit: PAGE_SIZE,
      },
      ac.signal
    )
      .then((r) => {
        if (ac.signal.aborted) return;
        setItems(r.items);
        setMeta({ total: r.total, totalPages: r.totalPages });
        setStatusState({ key: requestKey, status: "ready" });
      })
      .catch((e: unknown) => {
        if (ac.signal.aborted || (e as Error).name === "AbortError") return;
        setErrorMsg(e instanceof ApiError ? e.message : "Couldn't load listings.");
        setStatusState({ key: requestKey, status: "error" });
      });
    return () => ac.abort();
  }, [requestKey, debouncedSearch, filters.status, filters.page]);

  const load = useCallback(() => setRetry((n) => n + 1), []);

  /* ------------------------------ actions ------------------------------- */

  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [approveTarget, setApproveTarget] = useState<ModerationListing | null>(null);
  const [rejectTarget, setRejectTarget] = useState<ModerationListing | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ModerationListing | null>(null);

  /** Runs one mutation; resolves true only when the server confirmed it. */
  async function act(key: string, fn: () => Promise<string>, success: string): Promise<boolean> {
    if (busyKey) return false;
    setBusyKey(key);
    try {
      const message = await fn();
      toast.success(success, { description: message });
      return true;
    } catch (e) {
      toast.danger("Couldn't update listing", {
        description: e instanceof ApiError ? e.message : "Please try again.",
      });
      return false;
    } finally {
      setBusyKey(null);
      load();
    }
  }

  async function confirmApprove() {
    if (!approveTarget) return;
    const ok = await act(`approve:${approveTarget.id}`, () => decideListing(approveTarget.id, "approved"), "Listing approved");
    if (ok) setApproveTarget(null);
  }

  async function confirmReject(note: string) {
    if (!rejectTarget) return;
    const ok = await act(`reject:${rejectTarget.id}`, () => decideListing(rejectTarget.id, "rejected", note || undefined), "Listing rejected");
    if (ok) setRejectTarget(null);
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    const ok = await act(`delete:${deleteTarget.id}`, () => adminDeleteListing(deleteTarget.id), "Listing deleted");
    if (ok) setDeleteTarget(null);
  }

  async function toggleFeature(row: ModerationListing) {
    await act(
      `feature:${row.id}`,
      () => updateListingStatus(row.id, { isFeatured: !row.isFeatured }),
      row.isFeatured ? "Listing unfeatured" : "Listing featured"
    );
  }

  async function changeStatus(row: ModerationListing, status: ListingStatus) {
    await act(`status:${row.id}`, () => updateListingStatus(row.id, { status }), `Listing marked ${status}`);
  }

  const hasFilters = Boolean(debouncedSearch || filters.status);
  const totalPages = meta.totalPages ?? 1;

  return (
    <>
      <DashboardPageHeader
        title="Listing Moderation"
        description="Approve, reject, feature or remove marketplace listings. Only approved listings are publicly visible."
      />

      {/* Toolbar */}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2">
          <span className="text-sm font-semibold text-muted-foreground">Status</span>
          <select
            value={filters.status}
            onChange={(e) => setFilters({ status: e.target.value as "" | ListingStatus, page: 1 })}
            aria-label="Filter listings by status"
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
            {meta.total} listing{meta.total === 1 ? "" : "s"}
          </p>
        )}
        {hasFilters && sectionStatus === "ready" && items.length === 0 && (
          <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground">
            <Search className="size-4" aria-hidden="true" /> No matches
          </p>
        )}
      </div>

      {sectionStatus === "loading" ? (
        <LoadingState label="Loading listings…" />
      ) : sectionStatus === "error" ? (
        <ErrorState title="Couldn't load listings" message={errorMsg} onRetry={load} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={hasFilters ? Search : Package}
          title={hasFilters ? "No matching listings" : "No listings yet"}
          description={
            hasFilters ? "Try a different search term or status filter." : "Listings created by sellers will appear here."
          }
        />
      ) : (
        <>
          <DashboardTable
            headers={["Listing", "Seller", "Category", "Price", "Status", "Submitted", "Actions"]}
            minWidth={1040}
          >
            {items.map((row) => (
              <tr key={row.id} className="transition-colors hover:bg-muted/40">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    {row.image ? (
                      // Plain <img>: next/image cannot handle remote listing images here.
                      <img src={row.image} alt="" className="size-10 shrink-0 rounded-lg object-cover" />
                    ) : (
                      <span className="inline-flex size-10 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
                        <Package className="size-4" aria-hidden="true" />
                      </span>
                    )}
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-extrabold text-foreground">{row.title}</span>
                      {row.reviewMessage ? (
                        <span className="block max-w-56 truncate text-xs text-muted-foreground" title={row.reviewMessage}>
                          Note: {row.reviewMessage}
                        </span>
                      ) : (
                        <span className="block text-xs capitalize text-muted-foreground">{row.condition}</span>
                      )}
                    </span>
                  </div>
                </td>
                <td className="px-4 py-3 text-sm font-semibold text-muted-foreground">{row.sellerName ?? "—"}</td>
                <td className="px-4 py-3 text-sm font-semibold text-muted-foreground">{row.categoryName ?? "—"}</td>
                <td className="px-4 py-3 text-sm font-extrabold text-foreground">{formatPrice(row.price)}</td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={row.status} className="capitalize" />
                    {row.isFeatured ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-secondary/40 bg-secondary/10 px-2 py-0.5 text-xs font-bold text-secondary">
                        <Star className="size-3 fill-current" aria-hidden="true" /> Featured
                      </span>
                    ) : null}
                  </div>
                </td>
                <td className="px-4 py-3 text-sm text-muted-foreground">{formatDate(row.createdAt)}</td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {row.status === "pending" && (
                      <>
                        <button
                          type="button"
                          onClick={() => setApproveTarget(row)}
                          disabled={busyKey !== null}
                          aria-label={`Approve ${row.title}`}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-success/40 bg-success/5 px-3 text-xs font-bold text-success transition-colors hover:bg-success/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-success disabled:opacity-50"
                        >
                          <Check className="size-3.5" aria-hidden="true" /> Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => setRejectTarget(row)}
                          disabled={busyKey !== null}
                          aria-label={`Reject ${row.title}`}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-danger/40 bg-danger/5 px-3 text-xs font-bold text-danger transition-colors hover:bg-danger/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger disabled:opacity-50"
                        >
                          <Ban className="size-3.5" aria-hidden="true" /> Reject
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() => void toggleFeature(row)}
                      disabled={busyKey !== null}
                      aria-label={`${row.isFeatured ? "Unfeature" : "Feature"} ${row.title}`}
                      aria-pressed={row.isFeatured}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-bold text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50"
                    >
                      <Star className={row.isFeatured ? "size-3.5 fill-current text-secondary" : "size-3.5"} aria-hidden="true" />
                      {row.isFeatured ? "Unfeature" : "Feature"}
                    </button>

                    <select
                      value={row.status}
                      disabled={busyKey !== null}
                      onChange={(e) => void changeStatus(row, e.target.value as ListingStatus)}
                      aria-label={`Change status for ${row.title}`}
                      className="h-9 rounded-lg border border-border bg-card px-2 text-xs font-bold text-foreground outline-none transition focus:border-primary disabled:opacity-50"
                    >
                      {ROW_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={() => setDeleteTarget(row)}
                      disabled={busyKey !== null}
                      aria-label={`Delete ${row.title}`}
                      className="inline-flex size-9 items-center justify-center rounded-lg border border-danger/40 bg-danger/5 text-danger transition-colors hover:bg-danger/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger disabled:opacity-50"
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </DashboardTable>

          <DashboardPagination
            page={filters.page}
            totalPages={totalPages}
            total={meta.total ?? undefined}
            noun="listings"
            disabled={busyKey !== null}
            onPageChange={(p) => setFilters((f) => ({ ...f, page: p }))}
          />
        </>
      )}

      {/* --------------------------- confirm dialogs ------------------------- */}
      <ConfirmDialog
        open={approveTarget !== null}
        onOpenChange={(open) => !open && busyKey === null && setApproveTarget(null)}
        title="Approve this listing?"
        message={`${approveTarget?.title ?? "This listing"} will become publicly visible in the marketplace.`}
        confirmLabel="Approve"
        busy={busyKey !== null}
        onConfirm={() => void confirmApprove()}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && busyKey === null && setDeleteTarget(null)}
        title="Delete this listing?"
        message={`${deleteTarget?.title ?? "This listing"} will be permanently removed. Existing order history is kept.`}
        confirmLabel="Delete"
        destructive
        busy={busyKey !== null}
        onConfirm={() => void confirmDelete()}
      />

      <MessageDialog
        open={rejectTarget !== null}
        onOpenChange={(open) => !open && setRejectTarget(null)}
        title="Reject this listing?"
        description={`Tell the seller why ${rejectTarget?.title ?? "this listing"} was rejected. The note is stored with the listing and shown to the seller.`}
        label="Reason (shared with the seller)"
        placeholder="e.g. Photos don't match the description"
        confirmLabel="Reject"
        destructive
        busy={busyKey !== null}
        onConfirm={(note) => void confirmReject(note)}
      />
    </>
  );
}

export default function ModerationPage() {
  return (
    <RoleGuard allow={["admin"]}>
      <ModerationContent />
    </RoleGuard>
  );
}
