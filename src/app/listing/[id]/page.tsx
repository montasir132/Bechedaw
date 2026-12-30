import { cache } from "react";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { auth } from "@/lib/auth";
import {
  fetchListingDetails,
  fetchListingReviews,
  type Listing,
  type Review,
} from "@/lib/marketplace-api";
import { ApiError } from "@/lib/menu-api";
import { normalizeRole } from "@/components/shared/navbar/nav-links";
import ListingDetail from "@/components/listing/ListingDetail";
import ListingErrorState from "@/components/listing/ListingErrorState";

/**
 * Listing detail route. Data is fetched server-side (the view counter is
 * incremented by the API on this fetch) and `cache()` dedupes it between
 * generateMetadata and the page so a visit only counts once. The interactive
 * parts (gallery, wishlist, checkout) live in the client components below.
 */

const getListing = cache((id: string) => fetchListingDetails(id));
const getReviews = cache((id: string) => fetchListingReviews(id));

interface ListingPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ checkout?: string }>;
}

export async function generateMetadata({ params }: ListingPageProps): Promise<Metadata> {
  const { id } = await params;
  try {
    const listing = await getListing(id);
    return {
      title: `${listing.title} | Bechedaw.com`,
      description:
        listing.description?.slice(0, 155) ||
        `${listing.title} — pre-owned listing on Bechedaw.com.`,
    };
  } catch {
    return { title: "Listing | Bechedaw.com" };
  }
}

export default async function ListingPage({ params, searchParams }: ListingPageProps) {
  const { id } = await params;
  const { checkout } = await searchParams;

  // ---------- listing (error state with retry; 404 → notFound) ----------
  let listing: Listing;
  try {
    listing = await getListing(id);
  } catch (err) {
    if (err instanceof ApiError && (err.status === 404 || err.status === 400)) notFound();
    return (
      <ListingErrorState
        message={err instanceof ApiError ? err.message : "Couldn't load this listing right now."}
      />
    );
  }

  // ---------- reviews (non-fatal: the section renders its own error state) ----------
  let reviews: { items: Review[]; average: number; count: number } | null = null;
  let reviewsError: string | null = null;
  try {
    reviews = await getReviews(id);
  } catch (err) {
    reviewsError =
      err instanceof ApiError ? err.message : "Couldn't load reviews right now.";
  }

  // ---------- viewer (for wishlist + checkout gating) ----------
  const session = await auth.api.getSession({ headers: await headers() });
  const viewer = session?.user
    ? {
        id: session.user.id,
        role: normalizeRole(session.user.role as string | null),
      }
    : null;

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
      <ListingDetail
        listing={listing}
        reviews={reviews}
        reviewsError={reviewsError}
        viewer={viewer}
        checkoutCancelled={checkout === "cancelled"}
      />
    </main>
  );
}
