"use client";

/**
 * Buyer wishlist: GET /getWishlist → listing cards (shared ListingCard) with
 * a remove action via POST /toggleWishlist. Empty state points at the
 * marketplace browse page.
 */

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Heart, Trash2 } from "lucide-react";
import { toast } from "@heroui/react";
import { ApiError } from "@/lib/menu-api";
import { fetchWishlist, toggleWishlist, type Listing } from "@/lib/marketplace-api";
import ListingCard from "@/components/marketplace/ListingCard";
import DashboardPageHeader from "@/components/dashboard/DashboardPageHeader";
import ConfirmDialog from "@/components/dashboard/ConfirmDialog";
import EmptyState from "@/components/dashboard/EmptyState";
import ErrorState from "@/components/dashboard/ErrorState";
import LoadingState from "@/components/dashboard/LoadingState";
import { RoleGuard } from "@/components/dashboard/dashboard-user";

function WishlistContent() {
  const [items, setItems] = useState<Listing[] | null>(null);
  const [statusState, setStatusState] = useState<{ key: string; status: "error" | "ready" }>({ key: "", status: "ready" });
  const [errorMsg, setErrorMsg] = useState("");
  const [retry, setRetry] = useState(0);

  const [target, setTarget] = useState<Listing | null>(null);
  const [busy, setBusy] = useState(false);

  const requestKey = String(retry);
  const sectionStatus: "loading" | "error" | "ready" =
    statusState.key === requestKey ? statusState.status : "loading";

  useEffect(() => {
    const ac = new AbortController();
    fetchWishlist(ac.signal)
      .then((list) => {
        if (ac.signal.aborted) return;
        setItems(list);
        setStatusState({ key: requestKey, status: "ready" });
      })
      .catch((e: unknown) => {
        if (ac.signal.aborted || (e as Error).name === "AbortError") return;
        setErrorMsg(e instanceof ApiError ? e.message : "Couldn't load your wishlist.");
        setStatusState({ key: requestKey, status: "error" });
      });
    return () => ac.abort();
  }, [requestKey]);

  const load = useCallback(() => setRetry((n) => n + 1), []);

  async function confirmRemove() {
    if (!target || busy) return;
    setBusy(true);
    try {
      await toggleWishlist(target.id);
      toast.success("Removed from wishlist", { description: target.title });
      setItems((prev) => (prev ?? []).filter((l) => l.id !== target.id));
      setTarget(null);
    } catch (e) {
      toast.danger("Couldn't update your wishlist", {
        description: e instanceof ApiError ? e.message : "Please try again.",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <DashboardPageHeader
        title="Wishlist"
        description="Listings you saved for later. Tap one to open its listing page."
      />

      {sectionStatus === "loading" ? (
        <LoadingState label="Loading your wishlist…" />
      ) : sectionStatus === "error" ? (
        <ErrorState title="Couldn't load your wishlist" message={errorMsg} onRetry={load} />
      ) : (items?.length ?? 0) === 0 ? (
        <EmptyState
          icon={Heart}
          title="Your wishlist is empty"
          description="Save listings while you browse and they will show up here."
          action={
            <Link
              href="/marketplace"
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-bold text-white transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Browse the marketplace
            </Link>
          }
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {(items ?? []).map((listing) => (
            <div key={listing.id} className="flex flex-col gap-2">
              <ListingCard listing={listing} />
              <button
                type="button"
                onClick={() => setTarget(listing)}
                aria-label={`Remove ${listing.title} from your wishlist`}
                className="inline-flex h-9 w-fit items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-bold text-muted-foreground transition-colors hover:border-danger/40 hover:bg-danger/5 hover:text-danger focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger"
              >
                <Trash2 className="size-3.5" aria-hidden="true" /> Remove
              </button>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={target !== null}
        onOpenChange={(open) => !open && setTarget(null)}
        title="Remove from wishlist?"
        message={`“${target?.title ?? "This listing"}” will be removed from your saved items. You can save it again any time.`}
        confirmLabel="Remove"
        destructive
        busy={busy}
        onConfirm={() => void confirmRemove()}
      />
    </>
  );
}

export default function WishlistPage() {
  return (
    <RoleGuard allow={["user"]}>
      <WishlistContent />
    </RoleGuard>
  );
}
