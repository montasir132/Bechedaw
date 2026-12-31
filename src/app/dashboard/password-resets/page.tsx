"use client";

/**
 * Admin "Password Resets": review password recovery requests.
 *
 * Users request a reset from /forgot-password (POST /requestPasswordReset);
 * no email provider is configured, so an admin verifies identity out-of-band
 * and approves or rejects here. Approving returns a single-use 60-minute
 * reset code ONCE in the response — it is never stored in plaintext and never
 * shown again after this dialog is closed. Share it with the verified user,
 * who redeems it on /reset-password.
 */

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Copy, KeyRound, RefreshCw, XCircle } from "lucide-react";
import { toast } from "@heroui/react";
import { ApiError } from "@/lib/menu-api";
import {
  fetchPasswordResetRequests,
  reviewPasswordResetRequest,
  formatDate,
  type PageResult,
  type PasswordResetRequest,
} from "@/lib/marketplace-api";
import DashboardPageHeader from "@/components/dashboard/DashboardPageHeader";
import DashboardTable from "@/components/dashboard/DashboardTable";
import StatusBadge from "@/components/dashboard/StatusBadge";
import EmptyState from "@/components/dashboard/EmptyState";
import ErrorState from "@/components/dashboard/ErrorState";
import LoadingState from "@/components/dashboard/LoadingState";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { RoleGuard } from "@/components/dashboard/dashboard-user";

const PAGE_SIZE = 20;
const STATUS_FILTERS: { value: string; label: string }[] = [
  { value: "", label: "All" },
  { value: "pending", label: "Pending review" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
];

const btnBase =
  "inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50";

type Decision = "approved" | "rejected";

interface IssuedCode {
  email: string;
  name: string;
  token: string;
  expiresAt: string | null;
}

function PasswordResetsContent() {
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [retry, setRetry] = useState(0);
  const [data, setData] = useState<PageResult<PasswordResetRequest> | null>(null);
  const [state, setState] = useState<{ key: string; status: "error" | "ready" }>({ key: "", status: "ready" });
  const [errorMsg, setErrorMsg] = useState("");

  const requestKey = `${statusFilter}|${page}|${retry}`;
  const status: "loading" | "error" | "ready" = state.key === requestKey ? state.status : "loading";

  useEffect(() => {
    const ac = new AbortController();
    fetchPasswordResetRequests({ status: statusFilter || undefined, page, limit: PAGE_SIZE }, ac.signal)
      .then((res) => {
        if (ac.signal.aborted) return;
        setData(res);
        setState({ key: requestKey, status: "ready" });
      })
      .catch((e: unknown) => {
        if (ac.signal.aborted || (e as Error).name === "AbortError") return;
        setErrorMsg(e instanceof ApiError ? e.message : "Couldn't load password reset requests.");
        setState({ key: requestKey, status: "error" });
      });
    return () => ac.abort();
  }, [requestKey, statusFilter, page]);

  const load = useCallback(() => setRetry((n) => n + 1), []);

  const [target, setTarget] = useState<{ row: PasswordResetRequest; decision: Decision } | null>(null);
  const [reviewMessage, setReviewMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [issued, setIssued] = useState<IssuedCode | null>(null);

  async function runDecision() {
    if (!target || busy) return;
    setBusy(true);
    try {
      const res = await reviewPasswordResetRequest(target.row.id, target.decision, reviewMessage.trim() || undefined);
      if (target.decision === "approved" && res.resetToken) {
        setIssued({
          email: target.row.email,
          name: target.row.name || target.row.email,
          token: res.resetToken,
          expiresAt: res.tokenExpiresAt ?? null,
        });
        toast.success("Request approved", { description: "Share the one-time reset code with the verified user." });
      } else {
        toast.success(target.decision === "approved" ? "Request approved" : "Request rejected");
      }
      setTarget(null);
      setReviewMessage("");
      load();
    } catch (e) {
      toast.danger("Couldn't review the request", {
        description: e instanceof ApiError ? e.message : "Please try again.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function copyCode() {
    if (!issued) return;
    try {
      await navigator.clipboard.writeText(issued.token);
      toast.success("Reset code copied");
    } catch {
      toast.danger("Couldn't copy — select and copy the code manually.");
    }
  }

  const items = data?.items ?? [];
  const totalPages = data?.totalPages ?? 1;

  return (
    <>
      <DashboardPageHeader
        title="Password Resets"
        description="Review password recovery requests. Approving issues a one-time 60-minute reset code — share it only with the verified account owner."
        action={
          <button
            type="button"
            onClick={load}
            className={`${btnBase} border-border bg-card text-foreground hover:bg-muted focus-visible:outline-primary`}
          >
            <RefreshCw className="size-3.5" aria-hidden="true" /> Refresh
          </button>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2" role="group" aria-label="Filter reset requests">
        {STATUS_FILTERS.map((f) => (
          <button
            key={f.value || "all"}
            type="button"
            aria-pressed={statusFilter === f.value}
            onClick={() => {
              setStatusFilter(f.value);
              setPage(1);
            }}
            className={`inline-flex h-9 items-center rounded-full border px-3.5 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
              statusFilter === f.value
                ? "border-primary bg-primary text-white"
                : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {status === "loading" ? (
        <LoadingState label="Loading password reset requests…" />
      ) : status === "error" ? (
        <ErrorState title="Couldn't load password reset requests" message={errorMsg} onRetry={load} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={KeyRound}
          title={statusFilter === "pending" ? "No pending password reset requests" : "No password reset requests"}
          description="When a user requests a password reset from the sign-in page, it appears here for admin review."
        />
      ) : (
        <>
          <DashboardTable headers={["User", "Requested", "Status", "Decision", "Actions"]} minWidth={760}>
            {items.map((row) => {
              // Server computes `expired` (approved + past tokenExpiresAt + unused).
              const expired = Boolean(row.expired) || Boolean(row.usedAt);
              return (
                <tr key={row.id} className="transition-colors hover:bg-muted/40">
                  <td className="px-4 py-3">
                    <span className="block text-sm font-extrabold text-foreground">{row.name || "—"}</span>
                    <span className="block text-xs text-muted-foreground">{row.email}</span>
                  </td>
                  <td className="px-4 py-3 text-sm text-muted-foreground">{row.createdAt ? formatDate(row.createdAt) : "—"}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={row.status} className="capitalize" />
                    {expired ? (
                      <span className="mt-1 block text-[11px] font-bold text-[#A16207]">
                        {row.usedAt ? "Used" : "Code expired"}
                      </span>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 text-sm text-muted-foreground">
                    {row.reviewedAt ? `Reviewed ${formatDate(row.reviewedAt)}` : "—"}
                    {row.reviewMessage ? (
                      <span className="mt-0.5 block max-w-56 truncate text-xs">“{row.reviewMessage}”</span>
                    ) : null}
                  </td>
                  <td className="px-4 py-3">
                    {row.status === "pending" ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            setReviewMessage("");
                            setTarget({ row, decision: "approved" });
                          }}
                          className={`${btnBase} border-success/40 bg-success/10 text-success hover:bg-success/20 focus-visible:outline-success`}
                        >
                          <CheckCircle2 className="size-3.5" aria-hidden="true" /> Approve
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            setReviewMessage("");
                            setTarget({ row, decision: "rejected" });
                          }}
                          className={`${btnBase} border-danger/40 bg-danger/5 text-danger hover:bg-danger/10 focus-visible:outline-danger`}
                        >
                          <XCircle className="size-3.5" aria-hidden="true" /> Reject
                        </button>
                      </div>
                    ) : (
                      <span className="text-xs font-semibold text-muted-foreground">
                        {row.status === "approved" ? "Code issued (admin-only, shown once)" : "No actions"}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </DashboardTable>

          {totalPages > 1 ? (
            <div className="mt-4 flex items-center justify-between text-sm">
              <span className="text-muted-foreground">
                Page {data?.page ?? page} of {totalPages} · {data?.total ?? 0} requests
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className={`${btnBase} border-border bg-card text-foreground hover:bg-muted focus-visible:outline-primary`}
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className={`${btnBase} border-border bg-card text-foreground hover:bg-muted focus-visible:outline-primary`}
                >
                  Next
                </button>
              </div>
            </div>
          ) : null}
        </>
      )}

      {/* Approve/reject confirm with optional message */}
      <Dialog open={target !== null} onOpenChange={(open) => !open && !busy && setTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{target?.decision === "approved" ? "Approve this reset request?" : "Reject this reset request?"}</DialogTitle>
            <DialogDescription>
              {target?.decision === "approved"
                ? `Approving issues a single-use 60-minute reset code for ${target?.row.email}. It is shown to you once — share it only after verifying the requester's identity.`
                : `The user ${target?.row.email || ""} will not receive a reset code. You can add an optional note for the record.`}
            </DialogDescription>
          </DialogHeader>
          <label className="block space-y-1.5">
            <span className="text-sm font-bold text-foreground">Note to requester (optional)</span>
            <textarea
              value={reviewMessage}
              onChange={(e) => setReviewMessage(e.target.value)}
              rows={3}
              maxLength={500}
              placeholder={
                target?.decision === "approved"
                  ? "e.g. Verified by phone — code shared in person"
                  : "e.g. Identity could not be verified"
              }
              className="w-full resize-y rounded-xl border border-border bg-card px-3.5 py-2.5 text-[15px] text-foreground outline-none transition placeholder:text-muted-foreground focus:border-primary focus:ring-4 focus:ring-primary/15"
            />
          </label>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={busy} onClick={() => setTarget(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant={target?.decision === "approved" ? "default" : "destructive"}
              disabled={busy}
              onClick={() => void runDecision()}
            >
              {busy ? "Working…" : target?.decision === "approved" ? "Approve & issue code" : "Reject request"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* One-time reset code display */}
      <Dialog open={issued !== null} onOpenChange={(open) => !open && setIssued(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <KeyRound className="size-5 text-primary" aria-hidden="true" /> One-time reset code
            </DialogTitle>
            <DialogDescription>
              Share this code with {issued?.name} ({issued?.email}) through a verified channel. It can be used once
              and expires in 60 minutes. It will not be shown again.
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-xl border border-border bg-muted/40 p-3">
            <code className="block break-all font-mono text-sm font-bold text-foreground">{issued?.token}</code>
          </div>
          {issued?.expiresAt ? (
            <p className="text-xs text-muted-foreground">Expires {formatDate(issued.expiresAt)}</p>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => void copyCode()}>
              <Copy className="size-4" aria-hidden="true" /> Copy code
            </Button>
            <Button type="button" onClick={() => setIssued(null)}>
              Done — I&apos;ve shared it
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export default function PasswordResetsPage() {
  return (
    <RoleGuard allow={["admin"]}>
      <PasswordResetsContent />
    </RoleGuard>
  );
}
