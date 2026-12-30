"use client";

/**
 * Admin "Manage Users": GET /getUsers (search + role filter + pagination)
 * with block/unblock (PATCH /blockUser/:id), promote to seller
 * (PATCH /promoteToSeller/:id) and suspend/reinstate seller
 * (PATCH /suspendSeller/:id). Admins can never be granted via promote — the
 * server enforces that, and the action is hidden for admin rows here.
 */

import { useCallback, useEffect, useState } from "react";
import { Ban, ShieldCheck, Search, UserRound, UserPlus, PauseCircle, PlayCircle } from "lucide-react";
import { toast } from "@heroui/react";
import { ApiError } from "@/lib/menu-api";
import { formatDate, promoteToSeller, suspendSeller, type AdminUser } from "@/lib/marketplace-api";
import { fetchAdminUsers, setUserBlocked } from "@/components/dashboard/admin/admin-api";
import DashboardPageHeader from "@/components/dashboard/DashboardPageHeader";
import DashboardTable from "@/components/dashboard/DashboardTable";
import DashboardPagination from "@/components/dashboard/DashboardPagination";
import StatusBadge from "@/components/dashboard/StatusBadge";
import ConfirmDialog from "@/components/dashboard/ConfirmDialog";
import EmptyState from "@/components/dashboard/EmptyState";
import ErrorState from "@/components/dashboard/ErrorState";
import LoadingState from "@/components/dashboard/LoadingState";
import { RoleGuard, useDashboardSearch, useDashboardUser } from "@/components/dashboard/dashboard-user";

const PAGE_SIZE = 10;

const ROLE_OPTIONS = [
  { value: "", label: "All roles" },
  { value: "user", label: "Buyers" },
  { value: "seller", label: "Sellers" },
  { value: "admin", label: "Admins" },
];

const selectClass =
  "h-10 rounded-xl border border-border bg-card px-3 text-sm font-semibold text-foreground outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/15";

/** Legacy Better Auth role spellings → canonical marketplace roles. */
const normalizeRole = (raw: string): "user" | "seller" | "admin" | string => {
  const r = raw.trim().toLowerCase();
  if (r === "customer") return "user";
  if (r === "vendor") return "seller";
  return r;
};

const ROLE_LABELS: Record<string, string> = { user: "Buyer", seller: "Seller", admin: "Admin" };

function initials(name: string, email: string): string {
  const source = name.trim() || email;
  return source.slice(0, 1).toUpperCase();
}

function ManageUsersContent() {
  const me = useDashboardUser();
  const search = useDashboardSearch("Search users…");

  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [filters, setFilters] = useState<{ role: string; page: number }>({ role: "", page: 1 });
  const [retry, setRetry] = useState(0);

  // Debounce the navbar search, resetting to page 1 (async callback only).
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      setFilters((f) => ({ ...f, page: 1 }));
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const [items, setItems] = useState<AdminUser[]>([]);
  const [meta, setMeta] = useState<{ total: number | null; totalPages: number | null }>({ total: null, totalPages: null });
  const [statusState, setStatusState] = useState<{ key: string; status: "error" | "ready" }>({ key: "", status: "ready" });
  const [errorMsg, setErrorMsg] = useState("");

  const requestKey = `${debouncedSearch}|${filters.role}|${filters.page}|${retry}`;
  const sectionStatus: "loading" | "error" | "ready" =
    statusState.key === requestKey ? statusState.status : "loading";

  useEffect(() => {
    const ac = new AbortController();
    fetchAdminUsers(
      {
        search: debouncedSearch || undefined,
        role: filters.role || undefined,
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
        setErrorMsg(e instanceof ApiError ? e.message : "Couldn't load users.");
        setStatusState({ key: requestKey, status: "error" });
      });
    return () => ac.abort();
  }, [requestKey, debouncedSearch, filters.role, filters.page]);

  const load = useCallback(() => setRetry((n) => n + 1), []);

  /* ------------------------------ actions ------------------------------- */

  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [blockTarget, setBlockTarget] = useState<AdminUser | null>(null);
  const [promoteTarget, setPromoteTarget] = useState<AdminUser | null>(null);
  const [suspendTarget, setSuspendTarget] = useState<AdminUser | null>(null);

  async function act(key: string, fn: () => Promise<string>, success: string, successDesc?: string): Promise<boolean> {
    if (busyKey) return false;
    setBusyKey(key);
    try {
      const message = await fn();
      toast.success(success, { description: successDesc ?? message });
      return true;
    } catch (e) {
      toast.danger("Couldn't update the user", {
        description: e instanceof ApiError ? e.message : "Please try again.",
      });
      return false;
    } finally {
      setBusyKey(null);
      load();
    }
  }

  async function confirmBlock() {
    if (!blockTarget) return;
    const next = !blockTarget.isBlocked;
    const ok = await act(
      `block:${blockTarget.id}`,
      () => setUserBlocked(blockTarget.id, next),
      next ? "User blocked" : "User unblocked",
      `${blockTarget.name || blockTarget.email} is now ${next ? "blocked" : "active"}.`
    );
    if (ok) setBlockTarget(null);
  }

  async function confirmPromote() {
    if (!promoteTarget) return;
    const ok = await act(
      `promote:${promoteTarget.id}`,
      () => promoteToSeller(promoteTarget.id),
      "User promoted to seller",
      `${promoteTarget.name || promoteTarget.email} can now manage listings.`
    );
    if (ok) setPromoteTarget(null);
  }

  async function confirmSuspend() {
    if (!suspendTarget) return;
    const next = !suspendTarget.sellerSuspended;
    const ok = await act(
      `suspend:${suspendTarget.id}`,
      () => suspendSeller(suspendTarget.id, next),
      next ? "Seller suspended" : "Seller reinstated",
      `${suspendTarget.name || suspendTarget.email} ${next ? "can no longer manage listings" : "regained listing access"}.`
    );
    if (ok) setSuspendTarget(null);
  }

  const hasFilters = Boolean(debouncedSearch || filters.role);
  const totalPages = meta.totalPages ?? 1;

  return (
    <>
      <DashboardPageHeader
        title="Manage Users"
        description="Search every account, filter by role, block users, promote buyers to sellers or suspend sellers."
      />

      {/* Toolbar */}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2">
          <span className="text-sm font-semibold text-muted-foreground">Role</span>
          <select
            value={filters.role}
            onChange={(e) => setFilters({ role: e.target.value, page: 1 })}
            aria-label="Filter users by role"
            className={selectClass}
          >
            {ROLE_OPTIONS.map((o) => (
              <option key={o.value || "all"} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        {sectionStatus === "ready" && meta.total !== null && (
          <p className="text-sm font-semibold text-muted-foreground" aria-live="polite">
            {meta.total} user{meta.total === 1 ? "" : "s"}
          </p>
        )}
        {hasFilters && sectionStatus === "ready" && items.length === 0 && (
          <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground">
            <Search className="size-4" aria-hidden="true" /> No matches
          </p>
        )}
      </div>

      {sectionStatus === "loading" ? (
        <LoadingState label="Loading users…" />
      ) : sectionStatus === "error" ? (
        <ErrorState title="Couldn't load users" message={errorMsg} onRetry={load} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={hasFilters ? Search : UserRound}
          title={hasFilters ? "No matching users" : "No users yet"}
          description={hasFilters ? "Try a different search term or role filter." : "Registered accounts will appear here."}
        />
      ) : (
        <>
          <DashboardTable headers={["User", "Role", "Seller Status", "Account", "Joined", "Actions"]} minWidth={1020}>
            {items.map((u) => {
              const role = normalizeRole(u.role);
              const isSelf = u.id === me.id;
              return (
                <tr key={u.id} className="transition-colors hover:bg-muted/40">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <span
                        aria-hidden="true"
                        className="grid size-10 shrink-0 place-items-center rounded-full bg-pink-light text-sm font-extrabold text-primary"
                      >
                        {initials(u.name, u.email)}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-extrabold text-foreground">{u.name || "—"}</span>
                        <span className="block truncate text-xs text-muted-foreground">{u.email}</span>
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex h-6 items-center whitespace-nowrap rounded-full border px-2.5 text-xs font-bold ${
                        role === "admin"
                          ? "border-danger/40 bg-danger/10 text-danger"
                          : role === "seller"
                            ? "border-success/40 bg-success/10 text-success"
                            : "border-border bg-muted text-muted-foreground"
                      }`}
                    >
                      {ROLE_LABELS[role] ?? role}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {role === "seller" ? (
                      u.sellerSuspended ? (
                        <StatusBadge status="blocked" className="capitalize" />
                      ) : (
                        <StatusBadge status={u.sellerStatus ?? "active"} className="capitalize" />
                      )
                    ) : (
                      <span className="text-sm text-muted-foreground">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {u.isBlocked ? <StatusBadge status="blocked" /> : <StatusBadge status="active" />}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{formatDate(u.createdAt)}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      {!isSelf && (
                        <button
                          type="button"
                          onClick={() => setBlockTarget(u)}
                          disabled={busyKey !== null}
                          aria-label={`${u.isBlocked ? "Unblock" : "Block"} ${u.name || u.email}`}
                          className={
                            u.isBlocked
                              ? "inline-flex h-9 items-center gap-1.5 rounded-lg border border-success/40 bg-success/5 px-3 text-xs font-bold text-success transition-colors hover:bg-success/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-success disabled:opacity-50"
                              : "inline-flex h-9 items-center gap-1.5 rounded-lg border border-danger/40 bg-danger/5 px-3 text-xs font-bold text-danger transition-colors hover:bg-danger/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger disabled:opacity-50"
                          }
                        >
                          {u.isBlocked ? (
                            <>
                              <ShieldCheck className="size-3.5" aria-hidden="true" /> Unblock
                            </>
                          ) : (
                            <>
                              <Ban className="size-3.5" aria-hidden="true" /> Block
                            </>
                          )}
                        </button>
                      )}

                      {role === "user" && (
                        <button
                          type="button"
                          onClick={() => setPromoteTarget(u)}
                          disabled={busyKey !== null}
                          aria-label={`Promote ${u.name || u.email} to seller`}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-secondary/40 bg-secondary/10 px-3 text-xs font-bold text-secondary transition-colors hover:bg-secondary/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary disabled:opacity-50"
                        >
                          <UserPlus className="size-3.5" aria-hidden="true" /> Promote to seller
                        </button>
                      )}

                      {role === "seller" && (
                        <button
                          type="button"
                          onClick={() => setSuspendTarget(u)}
                          disabled={busyKey !== null}
                          aria-label={`${u.sellerSuspended ? "Reinstate" : "Suspend"} seller ${u.name || u.email}`}
                          className={
                            u.sellerSuspended
                              ? "inline-flex h-9 items-center gap-1.5 rounded-lg border border-success/40 bg-success/5 px-3 text-xs font-bold text-success transition-colors hover:bg-success/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-success disabled:opacity-50"
                              : "inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#EAB308]/50 bg-[#EAB308]/10 px-3 text-xs font-bold text-[#A16207] transition-colors hover:bg-[#EAB308]/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A16207] disabled:opacity-50"
                          }
                        >
                          {u.sellerSuspended ? (
                            <>
                              <PlayCircle className="size-3.5" aria-hidden="true" /> Reinstate
                            </>
                          ) : (
                            <>
                              <PauseCircle className="size-3.5" aria-hidden="true" /> Suspend
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </DashboardTable>

          <DashboardPagination
            page={filters.page}
            totalPages={totalPages}
            total={meta.total ?? undefined}
            noun="users"
            disabled={busyKey !== null}
            onPageChange={(p) => setFilters((f) => ({ ...f, page: p }))}
          />
        </>
      )}

      {/* --------------------------- confirm dialogs ------------------------- */}
      <ConfirmDialog
        open={blockTarget !== null}
        onOpenChange={(open) => !open && busyKey === null && setBlockTarget(null)}
        title={blockTarget?.isBlocked ? "Unblock this user?" : "Block this user?"}
        message={
          blockTarget?.isBlocked
            ? `${blockTarget?.name || blockTarget?.email || "This user"} will be able to sign in again.`
            : `${blockTarget?.name || blockTarget?.email || "This user"} will be signed out and prevented from signing in.`
        }
        confirmLabel={blockTarget?.isBlocked ? "Unblock" : "Block"}
        destructive={!blockTarget?.isBlocked}
        busy={busyKey !== null}
        onConfirm={() => void confirmBlock()}
      />

      <ConfirmDialog
        open={promoteTarget !== null}
        onOpenChange={(open) => !open && busyKey === null && setPromoteTarget(null)}
        title="Promote to seller?"
        message={`${promoteTarget?.name || promoteTarget?.email || "This user"} gains the seller role and can start creating listings immediately. Admin accounts can never be promoted.`}
        confirmLabel="Promote"
        busy={busyKey !== null}
        onConfirm={() => void confirmPromote()}
      />

      <ConfirmDialog
        open={suspendTarget !== null}
        onOpenChange={(open) => !open && busyKey === null && setSuspendTarget(null)}
        title={suspendTarget?.sellerSuspended ? "Reinstate this seller?" : "Suspend this seller?"}
        message={
          suspendTarget?.sellerSuspended
            ? `${suspendTarget?.name || suspendTarget?.email || "This seller"} will be able to create and manage listings again.`
            : `${suspendTarget?.name || suspendTarget?.email || "This seller"} keeps the seller role but can no longer create or manage listings.`
        }
        confirmLabel={suspendTarget?.sellerSuspended ? "Reinstate" : "Suspend"}
        destructive={!suspendTarget?.sellerSuspended}
        busy={busyKey !== null}
        onConfirm={() => void confirmSuspend()}
      />
    </>
  );
}

export default function ManageUsersPage() {
  return (
    <RoleGuard allow={["admin"]}>
      <ManageUsersContent />
    </RoleGuard>
  );
}
