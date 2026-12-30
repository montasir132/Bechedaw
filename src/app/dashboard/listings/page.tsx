"use client";

/**
 * Seller "My Listings": GET /getMyListings (status filter, title search,
 * pagination) with edit / delete / view actions. New listings land here with
 * `?created=1` so the banner can explain the moderation queue.
 *
 * Status and featured flags are admin-only on the server
 * (PATCH /updateListingStatus is verifyAdmin), so the seller's levers are
 * edit (PATCH /updateListing/:id) and delete (DELETE /deleteListing/:id).
 */

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Eye, Package, Pencil, PlusCircle, Search, Star, Trash2 } from "lucide-react";
import { toast } from "@heroui/react";
import { ApiError } from "@/lib/menu-api";
import {
  deleteListing,
  fetchMyListings,
  formatDate,
  formatPrice,
  type Listing,
  type ListingStatus,
} from "@/lib/marketplace-api";
import DashboardPageHeader from "@/components/dashboard/DashboardPageHeader";
import DashboardTable from "@/components/dashboard/DashboardTable";
import DashboardPagination from "@/components/dashboard/DashboardPagination";
import StatusBadge from "@/components/dashboard/StatusBadge";
import ConfirmDialog from "@/components/dashboard/ConfirmDialog";
import EmptyState from "@/components/dashboard/EmptyState";
import ErrorState from "@/components/dashboard/ErrorState";
import LoadingState from "@/components/dashboard/LoadingState";
import { RoleGuard, useDashboardSearch } from "@/components/dashboard/dashboard-user";

const PAGE_SIZE = 10;

const STATUS_OPTIONS: { value: "" | ListingStatus; label: string }[] = [
  { value: "", label: "All statuses" },
  { value: "pending", label: "Pending review" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
  { value: "inactive", label: "Inactive" },
  { value: "sold", label: "Sold" },
];

const selectClass =
  "h-10 rounded-xl border border-border bg-card px-3 text-sm font-semibold text-foreground outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/15";

function ListingsContent() {
  const search = useDashboardSearch("Search your listings…");
  const params = useSearchParams();
  const justCreated = params.get("created") === "1";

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

  const [items, setItems] = useState<Listing[]>([]);
  const [meta, setMeta] = useState<{ total: number | null; totalPages: number | null }>({ total: null, totalPages: null });
  const [statusState, setStatusState] = useState<{ key: string; status: "error" | "ready" }>({ key: "", status: "ready" });
  const [errorMsg, setErrorMsg] = useState("");

  const requestKey = `${debouncedSearch}|${filters.status}|${filters.page}|${retry}`;
  const sectionStatus: "loading" | "error" | "ready" =
    statusState.key === requestKey ? statusState.status : "loading";

  useEffect(() => {
    const ac = new AbortController();
    fetchMyListings(
      {
        search: debouncedSearch || undefined,
        status: filters.status || undefined,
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
        setErrorMsg(e instanceof ApiError ? e.message : "Couldn't load your listings.");
        setStatusState({ key: requestKey, status: "error" });
      });
    return () => ac.abort();
  }, [requestKey, debouncedSearch, filters.status, filters.page]);

  const load = useCallback(() => setRetry((n) => n + 1), []);

  /* ------------------------------ actions ------------------------------- */

  const [busy, setBusy] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Listing | null>(null);

  async function confirmDelete() {
    if (!deleteTarget || busy) return;
    setBusy(true);
    try {
      const message = await deleteListing(deleteTarget.id);
      toast.success("Listing deleted", { description: message });
      setDeleteTarget(null);
      load();
    } catch (e) {
      toast.danger("Couldn't delete the listing", {
        description: e instanceof ApiError ? e.message : "Please try again.",
      });
    } finally {
      setBusy(false);
    }
  }

  const hasFilters = Boolean(debouncedSearch || filters.status);

  return (
    <>
      <DashboardPageHeader
        title="My Listings"
        description="Everything you've put up for sale. New listings start in review and go public once an admin approves them."
        action={
          <Link
            href="/dashboard/listings/new"
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-white transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <PlusCircle className="size-4" aria-hidden="true" /> Add listing
          </Link>
        }
      />

      {justCreated && (
        <div
          role="status"
          className="mb-4 flex items-start gap-3 rounded-2xl border border-[#EAB308]/50 bg-[#EAB308]/10 px-4 py-3.5"
        >
          <Star className="mt-0.5 size-4 shrink-0 text-[#A16207]" aria-hidden="true" />
          <p className="text-sm font-semibold leading-6 text-[#A16207]">
            Your listing was submitted and is waiting for admin review. It will appear in the marketplace once it&apos;s
            approved — you&apos;ll see the status change here.
          </p>
        </div>
      )}

      {/* Toolbar */}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2">
          <span className="text-sm font-semibold text-muted-foreground">Status</span>
          <select
            value={filters.status}
            onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value as "" | ListingStatus, page: 1 }))}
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
        <LoadingState label="Loading your listings…" />
      ) : sectionStatus === "error" ? (
        <ErrorState title="Couldn't load listings" message={errorMsg} onRetry={load} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={hasFilters ? Search : Package}
          title={hasFilters ? "No matching listings" : "You haven't listed anything yet"}
          description={
            hasFilters ? "Try a different search term or status filter." : "List your first pre-owned item — it only takes a minute."
          }
          action={
            hasFilters ? undefined : (
              <Link
                href="/dashboard/listings/new"
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-bold text-white transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <PlusCircle className="size-4" aria-hidden="true" /> Add your first listing
              </Link>
            )
          }
        />
      ) : (
        <>
          <DashboardTable headers={["Listing", "Price", "Status", "Views", "Rating", "Created", "Actions"]} minWidth={940}>
            {items.map((row) => (
              <tr key={row.id} className="transition-colors hover:bg-muted/40">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    {row.image ? (
                      // Plain <img>: remote listing images are not on the next/image allowlist.
                      <img src={row.image} alt="" className="size-10 shrink-0 rounded-lg object-cover" />
                    ) : (
                      <span className="inline-flex size-10 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
                        <Package className="size-4" aria-hidden="true" />
                      </span>
                    )}
                    <span className="min-w-0">
                      <span className="block max-w-[22ch] truncate text-sm font-extrabold text-foreground">{row.title}</span>
                      <span className="block text-xs font-semibold text-muted-foreground">
                        {row.categoryName ?? "Uncategorised"} · {row.condition}
                      </span>
                    </span>
                  </div>
                </td>
                <td className="px-4 py-3 text-sm font-extrabold text-foreground">{formatPrice(row.price)}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={row.status} className="capitalize" />
                </td>
                <td className="px-4 py-3 text-sm font-semibold text-muted-foreground">{row.views}</td>
                <td className="px-4 py-3 text-sm font-semibold text-muted-foreground">
                  {row.rating.count > 0 ? `${row.rating.average.toFixed(1)} (${row.rating.count})` : "—"}
                </td>
                <td className="px-4 py-3 text-sm text-muted-foreground">{formatDate(row.createdAt)}</td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {(row.status === "approved" || row.status === "sold") && (
                      <Link
                        href={`/listing/${row.id}`}
                        aria-label={`View listing ${row.title}`}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-bold text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                      >
                        <Eye className="size-3.5" aria-hidden="true" /> View
                      </Link>
                    )}
                    <Link
                      href={`/dashboard/listings/${row.id}`}
                      aria-label={`Edit listing ${row.title}`}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-bold text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                    >
                      <Pencil className="size-3.5" aria-hidden="true" /> Edit
                    </Link>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(row)}
                      disabled={busy}
                      aria-label={`Delete listing ${row.title}`}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-danger/40 bg-danger/5 px-3 text-xs font-bold text-danger transition-colors hover:bg-danger/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger disabled:opacity-50"
                    >
                      <Trash2 className="size-3.5" aria-hidden="true" /> Delete
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </DashboardTable>

          <DashboardPagination
            page={filters.page}
            totalPages={meta.totalPages ?? 1}
            total={meta.total ?? undefined}
            noun="listings"
            disabled={busy}
            onPageChange={(p) => setFilters((f) => ({ ...f, page: p }))}
          />
        </>
      )}

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && !busy && setDeleteTarget(null)}
        title="Delete this listing?"
        message={`“${deleteTarget?.title ?? "This listing"}” will be removed from the marketplace. Existing orders keep their records, but the listing can't be restored.`}
        confirmLabel="Delete"
        destructive
        busy={busy}
        onConfirm={() => void confirmDelete()}
      />
    </>
  );
}

export default function SellerListingsPage() {
  return (
    <RoleGuard allow={["seller", "admin"]}>
      <ListingsContent />
    </RoleGuard>
  );
}
