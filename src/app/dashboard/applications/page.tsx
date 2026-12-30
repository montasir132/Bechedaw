"use client";

/**
 * Admin "Seller Applications": GET /getSellerApplications (status filter,
 * pagination) with a detail dialog backed by GET /getSellerApplication/:id —
 * the only endpoint that returns the uploaded ID document (`nidOrDocument`,
 * a base64 data URL). Approving grants the applicant the seller role
 * (server-side); rejecting requires a message.
 */

import { useCallback, useEffect, useState } from "react";
import { Ban, Check, Eye, FileCheck2, Search, Store } from "lucide-react";
import { toast } from "@heroui/react";
import { ApiError } from "@/lib/menu-api";
import { formatDate, type SellerApplication } from "@/lib/marketplace-api";
import {
  decideApplication,
  fetchAdminApplications,
  fetchApplicationDetail,
  type AdminApplication,
  type ApplicationDetail,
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const PAGE_SIZE = 10;

type AppStatus = "" | SellerApplication["status"];

const STATUS_OPTIONS: { value: AppStatus; label: string }[] = [
  { value: "", label: "All statuses" },
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
];

const selectClass =
  "h-10 rounded-xl border border-border bg-card px-3 text-sm font-semibold text-foreground outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/15";

function ApplicationsContent() {
  const search = useDashboardSearch("Search applications…");

  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [filters, setFilters] = useState<{ status: AppStatus; page: number }>({ status: "", page: 1 });
  const [retry, setRetry] = useState(0);

  // Debounce the navbar search (client-side: the API only filters by status).
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      setFilters((f) => ({ ...f, page: 1 }));
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const [all, setAll] = useState<AdminApplication[]>([]);
  const [meta, setMeta] = useState<{ total: number | null; totalPages: number | null }>({ total: null, totalPages: null });
  const [statusState, setStatusState] = useState<{ key: string; status: "error" | "ready" }>({ key: "", status: "ready" });
  const [errorMsg, setErrorMsg] = useState("");

  const requestKey = `${filters.status}|${filters.page}|${retry}`;
  const sectionStatus: "loading" | "error" | "ready" =
    statusState.key === requestKey ? statusState.status : "loading";

  useEffect(() => {
    const ac = new AbortController();
    fetchAdminApplications({ status: filters.status || undefined, page: filters.page, limit: PAGE_SIZE }, ac.signal)
      .then((r) => {
        if (ac.signal.aborted) return;
        setAll(r.items);
        setMeta({ total: r.total, totalPages: r.totalPages });
        setStatusState({ key: requestKey, status: "ready" });
      })
      .catch((e: unknown) => {
        if (ac.signal.aborted || (e as Error).name === "AbortError") return;
        setErrorMsg(e instanceof ApiError ? e.message : "Couldn't load applications.");
        setStatusState({ key: requestKey, status: "error" });
      });
    return () => ac.abort();
  }, [requestKey, filters.status, filters.page]);

  const load = useCallback(() => setRetry((n) => n + 1), []);

  // Client-side search over the current page (API has no search param).
  const q = debouncedSearch.trim().toLowerCase();
  const items = q
    ? all.filter((a) =>
        [a.businessName, a.userName, a.userEmail].filter(Boolean).some((v) => String(v).toLowerCase().includes(q))
      )
    : all;

  /* ------------------------------ actions ------------------------------- */

  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [approveTarget, setApproveTarget] = useState<AdminApplication | null>(null);
  const [rejectTarget, setRejectTarget] = useState<AdminApplication | null>(null);
  const [details, setDetails] = useState<{ id: string; data: ApplicationDetail | null; error: string | null } | null>(null);

  async function act(key: string, fn: () => Promise<string>, success: string, successDesc?: string): Promise<boolean> {
    if (busyKey) return false;
    setBusyKey(key);
    try {
      const message = await fn();
      toast.success(success, { description: successDesc ?? message });
      return true;
    } catch (e) {
      toast.danger("Couldn't review application", {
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
    const ok = await act(
      `approve:${approveTarget.id}`,
      () => decideApplication(approveTarget.id, "approved"),
      "Application approved",
      `${approveTarget.userName ?? "The applicant"} now has the seller role.`
    );
    if (ok) setApproveTarget(null);
  }

  async function confirmReject(note: string) {
    if (!rejectTarget) return;
    const ok = await act(`reject:${rejectTarget.id}`, () => decideApplication(rejectTarget.id, "rejected", note), "Application rejected");
    if (ok) setRejectTarget(null);
  }

  async function openDetails(app: AdminApplication) {
    setDetails({ id: app.id, data: null, error: null });
    try {
      const full = await fetchApplicationDetail(app.id);
      setDetails({ id: app.id, data: full, error: null });
    } catch (e) {
      setDetails({
        id: app.id,
        data: null,
        error: e instanceof ApiError ? e.message : "Couldn't load the application.",
      });
    }
  }

  const hasFilters = Boolean(q || filters.status);
  const totalPages = meta.totalPages ?? 1;

  return (
    <>
      <DashboardPageHeader
        title="Seller Applications"
        description="Review applicants and their ID documents. Approving grants the seller role so they can start listing."
      />

      {/* Toolbar */}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2">
          <span className="text-sm font-semibold text-muted-foreground">Status</span>
          <select
            value={filters.status}
            onChange={(e) => setFilters({ status: e.target.value as AppStatus, page: 1 })}
            aria-label="Filter applications by status"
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
            {meta.total} application{meta.total === 1 ? "" : "s"}
          </p>
        )}
        {hasFilters && sectionStatus === "ready" && items.length === 0 && (
          <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground">
            <Search className="size-4" aria-hidden="true" /> No matches
          </p>
        )}
      </div>

      {sectionStatus === "loading" ? (
        <LoadingState label="Loading applications…" />
      ) : sectionStatus === "error" ? (
        <ErrorState title="Couldn't load applications" message={errorMsg} onRetry={load} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={hasFilters ? Search : FileCheck2}
          title={hasFilters ? "No matching applications" : "No applications yet"}
          description={
            hasFilters ? "Try a different search term or status filter." : "Buyers who apply to become sellers appear here."
          }
        />
      ) : (
        <>
          <DashboardTable
            headers={["Business", "Applicant", "Submitted", "Status", "Actions"]}
            minWidth={860}
          >
            {items.map((row) => (
              <tr key={row.id} className="transition-colors hover:bg-muted/40">
                <td className="px-4 py-3">
                  <span className="flex items-center gap-3">
                    <span className="inline-flex size-10 shrink-0 place-items-center rounded-lg bg-pink-light text-primary">
                      <Store className="size-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-extrabold text-foreground">{row.businessName}</span>
                      <span className="block max-w-64 truncate text-xs text-muted-foreground" title={row.businessDescription}>
                        {row.businessDescription || "No description"}
                      </span>
                    </span>
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span className="block truncate text-sm font-bold text-foreground">{row.userName ?? "—"}</span>
                  <span className="block truncate text-xs text-muted-foreground">{row.userEmail ?? ""}</span>
                </td>
                <td className="px-4 py-3 text-sm text-muted-foreground">{formatDate(row.createdAt)}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={row.status} className="capitalize" />
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void openDetails(row)}
                      disabled={busyKey !== null}
                      aria-label={`View application from ${row.businessName}`}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-bold text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50"
                    >
                      <Eye className="size-3.5" aria-hidden="true" /> Details
                    </button>
                    {row.status === "pending" && (
                      <>
                        <button
                          type="button"
                          onClick={() => setApproveTarget(row)}
                          disabled={busyKey !== null}
                          aria-label={`Approve application from ${row.businessName}`}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-success/40 bg-success/5 px-3 text-xs font-bold text-success transition-colors hover:bg-success/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-success disabled:opacity-50"
                        >
                          <Check className="size-3.5" aria-hidden="true" /> Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => setRejectTarget(row)}
                          disabled={busyKey !== null}
                          aria-label={`Reject application from ${row.businessName}`}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-danger/40 bg-danger/5 px-3 text-xs font-bold text-danger transition-colors hover:bg-danger/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger disabled:opacity-50"
                        >
                          <Ban className="size-3.5" aria-hidden="true" /> Reject
                        </button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </DashboardTable>

          <DashboardPagination
            page={filters.page}
            totalPages={totalPages}
            total={meta.total ?? undefined}
            noun="applications"
            disabled={busyKey !== null}
            onPageChange={(p) => setFilters((f) => ({ ...f, page: p }))}
          />
        </>
      )}

      {/* --------------------------- confirm dialogs ------------------------- */}
      <ConfirmDialog
        open={approveTarget !== null}
        onOpenChange={(open) => !open && busyKey === null && setApproveTarget(null)}
        title="Approve this application?"
        message={`Approving grants ${approveTarget?.userName ?? "this applicant"} the seller role immediately — they can then create and manage listings.`}
        confirmLabel="Approve"
        busy={busyKey !== null}
        onConfirm={() => void confirmApprove()}
      />

      <MessageDialog
        open={rejectTarget !== null}
        onOpenChange={(open) => !open && setRejectTarget(null)}
        title="Reject this application?"
        description="A rejection message is required — the applicant keeps the buyer role and can reapply later."
        label="Reason (required)"
        placeholder="e.g. The ID document is unreadable"
        required
        confirmLabel="Reject"
        destructive
        busy={busyKey !== null}
        onConfirm={(note) => void confirmReject(note)}
      />

      {/* ----------------------------- details ------------------------------ */}
      <Dialog open={details !== null} onOpenChange={(open) => !open && setDetails(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Seller application</DialogTitle>
            <DialogDescription>
              {details?.data ? `${details.data.businessName} · ${details.data.userName ?? "Unknown applicant"}` : "Loading application…"}
            </DialogDescription>
          </DialogHeader>

          {details ? (
            details.error ? (
              <ErrorState title="Couldn't load the application" message={details.error} />
            ) : !details.data ? (
              <div className="py-4">
                <LoadingState label="Loading application…" className="min-h-32 shadow-none" />
              </div>
            ) : (
              <div className="space-y-4">
                <dl className="grid gap-3 sm:grid-cols-2">
                  <Detail label="Business Name" value={details.data.businessName} />
                  <Detail label="Applicant" value={details.data.userName ?? "—"} />
                  <Detail label="Email" value={details.data.userEmail ?? "—"} />
                  <Detail label="Status" value={details.data.status} capitalize />
                  <Detail label="Submitted" value={formatDate(details.data.createdAt)} />
                  <Detail label="Reviewed" value={formatDate(details.data.reviewedAt)} />
                </dl>

                <div>
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-muted-foreground">Business description</h3>
                  <p className="mt-1 whitespace-pre-line text-sm leading-6 text-foreground">{details.data.businessDescription || "—"}</p>
                </div>

                {details.data.reviewMessage ? (
                  <div className="rounded-xl border border-border bg-muted/50 p-3">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-muted-foreground">Review message</h3>
                    <p className="mt-1 text-sm leading-6 text-foreground">{details.data.reviewMessage}</p>
                  </div>
                ) : null}

                <div>
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-muted-foreground">ID document</h3>
                  {details.data.nidOrDocument ? (
                    // Base64 data URL from the admin-only detail endpoint.
                    <img
                      src={details.data.nidOrDocument}
                      alt={`Identity document submitted by ${details.data.userName ?? "the applicant"}`}
                      className="mt-2 max-h-72 w-full rounded-xl border border-border object-contain"
                    />
                  ) : (
                    <p className="mt-1 text-sm text-muted-foreground">No document on file.</p>
                  )}
                </div>
              </div>
            )
          ) : null}

          <DialogFooter>
            <button
              type="button"
              onClick={() => setDetails(null)}
              className="inline-flex h-10 items-center rounded-xl border border-border bg-card px-4 text-sm font-bold text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Close
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function Detail({ label, value, capitalize = false }: { label: string; value: string; capitalize?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-extrabold uppercase tracking-wider text-muted-foreground">{label}</dt>
      <dd
        className={`mt-1 break-words text-sm font-bold text-foreground ${capitalize ? "capitalize" : ""}`}
        title={value}
      >
        {value}
      </dd>
    </div>
  );
}

export default function ApplicationsPage() {
  return (
    <RoleGuard allow={["admin"]}>
      <ApplicationsContent />
    </RoleGuard>
  );
}
