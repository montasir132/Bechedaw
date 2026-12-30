"use client";

/**
 * Edit listing: PATCH /updateListing/:id. The listing is fetched with the
 * seller's JWT (GET /getListingDetails/:id is optionalAuth — a Bearer token
 * is what lets owners open their own pending/rejected listings), then the
 * shared ListingForm pre-fills and submits. Status/isFeatured are admin-only
 * on the server, so this page only edits content fields.
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Loader2 } from "lucide-react";
import { toast } from "@heroui/react";
import { ApiError, authedRequest, obj } from "@/lib/menu-api";
import {
  normalizeListing,
  updateListing,
  url,
  withId,
  type Listing,
  type ListingInput,
} from "@/lib/marketplace-api";
import DashboardPageHeader from "@/components/dashboard/DashboardPageHeader";
import ErrorState from "@/components/dashboard/ErrorState";
import LoadingState from "@/components/dashboard/LoadingState";
import StatusBadge from "@/components/dashboard/StatusBadge";
import ListingForm from "@/components/dashboard/seller/ListingForm";
import { RoleGuard } from "@/components/dashboard/dashboard-user";

/** Authenticated listing fetch (owner/admin visibility for non-public statuses). */
async function fetchOwnListing(id: string, signal?: AbortSignal): Promise<Listing> {
  const json = await authedRequest(withId(url("NEXT_PUBLIC_GET_LISTING_DETAILS_API_URL", "/getListingDetails"), id), { signal });
  const listing = normalizeListing(obj(obj(json).data));
  if (!listing) throw new ApiError("This listing isn't available right now.", 404);
  return listing;
}

function EditListingContent() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = params.id;

  const [listing, setListing] = useState<Listing | null>(null);
  const [loadState, setLoadState] = useState<{ key: string; status: "loading" | "error" | "ready" }>({ key: "", status: "loading" });
  const [loadError, setLoadError] = useState("");
  const [retry, setRetry] = useState(0);

  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const requestKey = `${id}|${retry}`;
  const status: "loading" | "error" | "ready" = loadState.key === requestKey ? loadState.status : "loading";

  useEffect(() => {
    const ac = new AbortController();
    fetchOwnListing(id, ac.signal)
      .then((l) => {
        if (ac.signal.aborted) return;
        setListing(l);
        setLoadState({ key: requestKey, status: "ready" });
      })
      .catch((e: unknown) => {
        if (ac.signal.aborted || (e as Error).name === "AbortError") return;
        setLoadError(e instanceof ApiError ? e.message : "Couldn't load this listing.");
        setLoadState({ key: requestKey, status: "error" });
      });
    return () => ac.abort();
  }, [id, requestKey]);

  async function handleUpdate(input: ListingInput) {
    if (submitting) return;
    setSubmitting(true);
    setServerError(null);
    try {
      await updateListing(id, input);
      toast.success("Listing updated", {
        description: "Your changes are saved. Content edits keep the listing's current review status.",
      });
      router.push("/dashboard/listings");
    } catch (e) {
      const message = e instanceof ApiError ? e.message : "Couldn't update the listing. Please try again.";
      setServerError(message);
      toast.danger("Couldn't update the listing", { description: message });
    } finally {
      setSubmitting(false);
    }
  }

  if (status === "loading") {
    return <LoadingState label="Loading your listing…" />;
  }

  if (status === "error" || !listing) {
    return (
      <>
        <DashboardPageHeader title="Edit Listing" description="Update the details of your listing." />
        <ErrorState title="Couldn't load this listing" message={loadError} onRetry={() => setRetry((n) => n + 1)} />
      </>
    );
  }

  return (
    <>
      <DashboardPageHeader
        title="Edit Listing"
        description="Changes are reviewed against the same rules as new listings — accurate titles, prices and photos keep your account in good standing."
        action={
          <div className="flex items-center gap-3">
            <StatusBadge status={listing.status} className="capitalize" />
            <Link
              href="/dashboard/listings"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-border bg-card px-4 text-sm font-bold text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <ArrowLeft className="size-4" aria-hidden="true" /> Back to listings
            </Link>
          </div>
        }
      />

      {serverError && (
        <div role="alert" className="mb-4 rounded-2xl border border-danger/30 bg-danger/5 px-4 py-3.5 text-sm font-semibold text-danger">
          {serverError}
        </div>
      )}

      <div className="rounded-2xl border border-border bg-card p-5 sm:p-6">
        <ListingForm
          initial={{
            title: listing.title,
            description: listing.description,
            price: listing.price,
            categoryId: listing.categoryId ?? "",
            condition: listing.condition,
            location: listing.location,
            images: listing.images.length ? listing.images : [""],
          }}
          submitLabel={submitting ? "Saving…" : "Save changes"}
          submitting={submitting}
          serverError={serverError}
          onSubmit={(input) => void handleUpdate(input)}
        />
        {submitting && (
          <p className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-muted-foreground" role="status">
            <Loader2 className="size-4 animate-spin text-primary" aria-hidden="true" /> Saving your changes…
          </p>
        )}
      </div>
    </>
  );
}

export default function EditListingPage() {
  return (
    <RoleGuard allow={["seller", "admin"]}>
      <EditListingContent />
    </RoleGuard>
  );
}
