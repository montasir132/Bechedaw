"use client";

/**
 * Admin "Categories": GET /getAllCategories (incl. inactive) with create,
 * edit (name/description/active) and delete. The server refuses to delete a
 * category that still has listings and explains why — that message is
 * surfaced verbatim in a toast.
 */

import { useCallback, useEffect, useState } from "react";
import { Pencil, PlusCircle, Search, Tags, Trash2 } from "lucide-react";
import { toast } from "@heroui/react";
import { ApiError } from "@/lib/menu-api";
import { formatDate } from "@/lib/marketplace-api";
import {
  createCategory,
  deleteCategory,
  fetchAdminCategories,
  updateCategory,
  type AdminCategory,
} from "@/components/dashboard/admin/admin-api";
import DashboardPageHeader from "@/components/dashboard/DashboardPageHeader";
import DashboardTable from "@/components/dashboard/DashboardTable";
import StatusBadge from "@/components/dashboard/StatusBadge";
import ConfirmDialog from "@/components/dashboard/ConfirmDialog";
import EmptyState from "@/components/dashboard/EmptyState";
import ErrorState from "@/components/dashboard/ErrorState";
import LoadingState from "@/components/dashboard/LoadingState";
import { RoleGuard } from "@/components/dashboard/dashboard-user";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const inputClass =
  "mt-1.5 w-full rounded-xl border border-border bg-card px-3 py-2 text-sm font-medium text-foreground outline-none transition placeholder:text-muted-foreground focus:border-primary focus:ring-4 focus:ring-primary/15 disabled:opacity-60";

type EditorState = {
  mode: "create" | "edit";
  id: string | null;
  name: string;
  description: string;
  isActive: boolean;
};

function CategoriesContent() {
  const [retry, setRetry] = useState(0);
  const [items, setItems] = useState<AdminCategory[]>([]);
  const [statusState, setStatusState] = useState<{ key: string; status: "error" | "ready" }>({ key: "", status: "ready" });
  const [errorMsg, setErrorMsg] = useState("");
  const [filter, setFilter] = useState("");

  const requestKey = String(retry);
  const sectionStatus: "loading" | "error" | "ready" =
    statusState.key === requestKey ? statusState.status : "loading";

  useEffect(() => {
    const ac = new AbortController();
    fetchAdminCategories(ac.signal)
      .then((rows) => {
        if (ac.signal.aborted) return;
        setItems(rows);
        setStatusState({ key: requestKey, status: "ready" });
      })
      .catch((e: unknown) => {
        if (ac.signal.aborted || (e as Error).name === "AbortError") return;
        setErrorMsg(e instanceof ApiError ? e.message : "Couldn't load categories.");
        setStatusState({ key: requestKey, status: "error" });
      });
    return () => ac.abort();
  }, [requestKey]);

  const load = useCallback(() => setRetry((n) => n + 1), []);

  /* ------------------------------ actions ------------------------------- */

  const [busy, setBusy] = useState(false);
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminCategory | null>(null);

  function openCreate() {
    setEditor({ mode: "create", id: null, name: "", description: "", isActive: true });
  }

  function openEdit(row: AdminCategory) {
    setEditor({ mode: "edit", id: row.id, name: row.name, description: row.description, isActive: row.isActive });
  }

  async function saveEditor() {
    if (!editor || busy) return;
    const name = editor.name.trim();
    if (name.length < 2 || name.length > 80) {
      toast.danger("Check the category name", { description: "Name must be 2–80 characters." });
      return;
    }
    if (editor.description.length > 500) {
      toast.danger("Check the description", { description: "Description must be at most 500 characters." });
      return;
    }

    setBusy(true);
    try {
      if (editor.mode === "create") {
        const message = await createCategory({ name, description: editor.description.trim() || undefined });
        toast.success("Category created", { description: message });
      } else {
        const message = await updateCategory(editor.id as string, {
          name,
          description: editor.description.trim(),
          isActive: editor.isActive,
        });
        toast.success("Category updated", { description: message });
      }
      setEditor(null);
    } catch (e) {
      toast.danger(editor.mode === "create" ? "Couldn't create the category" : "Couldn't update the category", {
        description: e instanceof ApiError ? e.message : "Please try again.",
      });
    } finally {
      setBusy(false);
      load();
    }
  }

  async function confirmDelete() {
    if (!deleteTarget || busy) return;
    setBusy(true);
    try {
      const message = await deleteCategory(deleteTarget.id);
      toast.success("Category deleted", { description: message });
      setDeleteTarget(null);
    } catch (e) {
      // e.g. `"Books" still has 12 listing(s). Reassign them first…` — shown as-is.
      toast.danger("Couldn't delete the category", {
        description: e instanceof ApiError ? e.message : "Please try again.",
      });
    } finally {
      setBusy(false);
      load();
    }
  }

  const q = filter.trim().toLowerCase();
  const visible = q
    ? items.filter((c) => c.name.toLowerCase().includes(q) || c.description.toLowerCase().includes(q))
    : items;

  return (
    <>
      <DashboardPageHeader
        title="Categories"
        description="Every browse category on the marketplace, including inactive ones. Categories with listings can be deactivated but not deleted."
        action={
          <Button onClick={openCreate} className="inline-flex h-11 items-center gap-2">
            <PlusCircle className="size-4" aria-hidden="true" /> New category
          </Button>
        }
      />

      {/* Toolbar */}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <label className="relative">
          <span className="sr-only">Filter categories</span>
          <input
            type="search"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter categories…"
            className="h-10 w-56 rounded-xl border border-border bg-card px-3 text-sm font-semibold text-foreground outline-none transition placeholder:text-muted-foreground focus:border-primary focus:ring-4 focus:ring-primary/15"
          />
        </label>
        {sectionStatus === "ready" && (
          <p className="text-sm font-semibold text-muted-foreground" aria-live="polite">
            {items.length} categor{items.length === 1 ? "y" : "ies"}
          </p>
        )}
      </div>

      {sectionStatus === "loading" ? (
        <LoadingState label="Loading categories…" />
      ) : sectionStatus === "error" ? (
        <ErrorState title="Couldn't load categories" message={errorMsg} onRetry={load} />
      ) : visible.length === 0 ? (
        <EmptyState
          icon={q ? Search : Tags}
          title={q ? "No matching categories" : "No categories yet"}
          description={q ? "Try a different filter." : "Create the first category to structure the marketplace."}
          action={!q ? <Button onClick={openCreate}>New category</Button> : undefined}
        />
      ) : (
        <DashboardTable headers={["Category", "Status", "Created", "Actions"]} minWidth={760}>
          {visible.map((row) => (
            <tr key={row.id} className="transition-colors hover:bg-muted/40">
              <td className="px-4 py-3">
                <span className="flex items-center gap-3">
                  <span className="inline-flex size-10 shrink-0 place-items-center rounded-lg bg-pink-light text-primary">
                    <Tags className="size-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-extrabold text-foreground">{row.name}</span>
                    <span className="block max-w-md truncate text-xs text-muted-foreground" title={row.description}>
                      {row.description || "No description"}
                    </span>
                  </span>
                </span>
              </td>
              <td className="px-4 py-3">
                <StatusBadge status={row.isActive ? "active" : "inactive"} />
              </td>
              <td className="px-4 py-3 text-sm text-muted-foreground">{formatDate(row.createdAt)}</td>
              <td className="px-4 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEdit(row)}
                    disabled={busy}
                    aria-label={`Edit category ${row.name}`}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-bold text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50"
                  >
                    <Pencil className="size-3.5" aria-hidden="true" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(row)}
                    disabled={busy}
                    aria-label={`Delete category ${row.name}`}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-danger/40 bg-danger/5 px-3 text-xs font-bold text-danger transition-colors hover:bg-danger/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger disabled:opacity-50"
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" /> Delete
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </DashboardTable>
      )}

      {/* ------------------------------ editor ------------------------------- */}
      <Dialog open={editor !== null} onOpenChange={(open) => !open && !busy && setEditor(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editor?.mode === "create" ? "New category" : "Edit category"}</DialogTitle>
            <DialogDescription>
              {editor?.mode === "create"
                ? "Categories power the marketplace browse filters."
                : "Changes apply everywhere the category is shown."}
            </DialogDescription>
          </DialogHeader>

          {editor ? (
            <div className="space-y-4">
              <label className="block">
                <span className="text-xs font-extrabold uppercase tracking-wider text-muted-foreground">
                  Name <span className="text-danger">*</span>
                </span>
                <input
                  value={editor.name}
                  onChange={(e) => setEditor((s) => (s ? { ...s, name: e.target.value } : s))}
                  minLength={2}
                  maxLength={80}
                  placeholder="e.g. Electronics"
                  disabled={busy}
                  className={inputClass}
                />
                <span className="mt-1 block text-right text-xs text-muted-foreground">{editor.name.length}/80</span>
              </label>

              <label className="block">
                <span className="text-xs font-extrabold uppercase tracking-wider text-muted-foreground">Description</span>
                <textarea
                  value={editor.description}
                  onChange={(e) => setEditor((s) => (s ? { ...s, description: e.target.value } : s))}
                  rows={3}
                  maxLength={500}
                  placeholder="What shoppers find in this category"
                  disabled={busy}
                  className={`${inputClass} resize-none`}
                />
                <span className="mt-1 block text-right text-xs text-muted-foreground">{editor.description.length}/500</span>
              </label>

              <label className="flex items-center gap-2 text-sm font-bold text-foreground">
                <input
                  type="checkbox"
                  checked={editor.isActive}
                  onChange={(e) => setEditor((s) => (s ? { ...s, isActive: e.target.checked } : s))}
                  disabled={busy}
                  className="size-4 rounded border-border accent-[var(--primary)]"
                />
                Active (visible to shoppers)
              </label>
            </div>
          ) : null}

          <DialogFooter>
            <Button variant="outline" disabled={busy} onClick={() => setEditor(null)}>
              Cancel
            </Button>
            <Button disabled={busy || !editor?.name.trim()} onClick={() => void saveEditor()}>
              {busy ? "Saving…" : editor?.mode === "create" ? "Create" : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && !busy && setDeleteTarget(null)}
        title="Delete this category?"
        message={`${deleteTarget?.name ?? "This category"} will be removed. If listings still use it, the server will refuse and explain why.`}
        confirmLabel="Delete"
        destructive
        busy={busy}
        onConfirm={() => void confirmDelete()}
      />
    </>
  );
}

export default function CategoriesPage() {
  return (
    <RoleGuard allow={["admin"]}>
      <CategoriesContent />
    </RoleGuard>
  );
}
