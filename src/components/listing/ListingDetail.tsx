"use client";

/**
 * Listing detail body: gallery + summary/seller/actions, full description and
 * the reviews section. Data (listing, reviews, viewer) is fetched server-side
 * by the route and passed in; only interactive bits live here.
 */

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Calendar, Eye, MapPin, ShieldCheck, Store, X } from "lucide-react";
import { formatDate, formatPrice, type Listing, type Review } from "@/lib/marketplace-api";
import type { UserRole } from "@/components/shared/navbar/nav-links";
import { CONDITION_LABELS, CONDITION_TONES } from "@/components/marketplace/marketplace-data";
import ListingActions from "./ListingActions";
import PremiumSellerBadge from "@/components/shared/PremiumSellerBadge";
import ListingGallery from "./ListingGallery";
import ReviewsSection, { Stars } from "./ReviewsSection";
import SellerReviews from "./SellerReviews";

interface ListingDetailProps {
  listing: Listing;
  reviews: { items: Review[]; average: number; count: number } | null;
  reviewsError: string | null;
  viewer: { id: string; role: UserRole | null } | null;
  checkoutCancelled: boolean;
}

const badgeCls = "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold";

export default function ListingDetail({
  listing,
  reviews,
  reviewsError,
  viewer,
  checkoutCancelled,
}: ListingDetailProps) {
  const [cancelledDismissed, setCancelledDismissed] = useState(false);

  const seller = listing.seller ?? null;
  const sellerName = seller?.name || listing.sellerName || "Bechedaw seller";
  const rated = listing.rating.count > 0;

  return (
    <div className="space-y-10">
      {/* ---------- cancelled-checkout notice (Stripe cancel_url) ---------- */}
      {checkoutCancelled && !cancelledDismissed && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-2xl border border-warning/50 bg-warning/10 p-4"
        >
          <div className="min-w-0 flex-1">
            <p className="font-bold text-foreground">Checkout cancelled</p>
            <p className="mt-0.5 text-sm text-muted-foreground">
              No payment was taken. You can start checkout again whenever you&apos;re ready.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCancelledDismissed(true)}
            aria-label="Dismiss checkout cancelled notice"
            className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-warning/15 hover:text-foreground"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* ---------- back link ---------- */}
      <Link
        href="/marketplace"
        className="group inline-flex items-center gap-2 text-sm font-bold text-muted-foreground transition-colors hover:text-primary"
      >
        <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-1" aria-hidden="true" />
        Back to marketplace
      </Link>

      {/* ---------- main grid ---------- */}
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:gap-10">
        <ListingGallery images={listing.images} title={listing.title} />

        <div className="flex flex-col gap-4">
          {/* badges */}
          <div className="flex flex-wrap gap-2">
            <span className={`${badgeCls} ${CONDITION_TONES[listing.condition]}`}>
              {CONDITION_LABELS[listing.condition]}
            </span>
            {listing.categoryName && (
              <span className={`${badgeCls} bg-pink-light text-primary`}>{listing.categoryName}</span>
            )}
            {listing.location && (
              <span className={`${badgeCls} bg-muted text-muted-foreground`}>
                <MapPin className="size-3.5" aria-hidden="true" />
                {listing.location}
              </span>
            )}
          </div>

          <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-foreground sm:text-4xl">
            {listing.title}
          </h1>

          <p className="text-4xl font-extrabold text-primary">{formatPrice(listing.price)}</p>

          {/* rating + views */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <Stars value={listing.rating.average} />
              {rated ? (
                <span className="font-semibold text-foreground">
                  {listing.rating.average.toFixed(1)} ({listing.rating.count})
                </span>
              ) : (
                <span>No reviews yet</span>
              )}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Eye className="size-4" aria-hidden="true" />
              {listing.views} {listing.views === 1 ? "view" : "views"}
            </span>
            {listing.createdAt && (
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="size-4" aria-hidden="true" />
                Listed {formatDate(listing.createdAt)}
              </span>
            )}
          </div>

          {/* seller block */}
          <div className="rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow)]">
            <div className="flex items-center gap-3">
              <span
                aria-hidden="true"
                className="grid size-11 shrink-0 place-items-center rounded-full bg-pink-light text-base font-extrabold text-primary"
              >
                {sellerName.charAt(0).toUpperCase()}
              </span>
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2 font-bold text-foreground">
                  <Store className="size-4 text-primary" aria-hidden="true" />
                  {sellerName}
                  {seller?.sellerStatus && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide ${
                        seller.sellerStatus === "approved"
                          ? "bg-success/10 text-success"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {seller.sellerStatus}
                    </span>
                  )}
                  {seller?.isPremium ? <PremiumSellerBadge size="md" /> : null}
                </p>
                <p className="mt-0.5 truncate text-sm text-muted-foreground">
                  {seller?.businessName || "Independent seller"}
                  {seller?.memberSince ? ` · Member since ${formatDate(seller.memberSince)}` : ""}
                </p>
              </div>
            </div>
            <p className="mt-3 flex items-start gap-2 text-xs leading-5 text-muted-foreground">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
              Verified seller — application and ID document reviewed by Bechedaw admins.
            </p>
          </div>

          <ListingActions
            listing={{ id: listing.id, title: listing.title, price: listing.price, sellerId: listing.sellerId }}
            viewer={viewer}
          />
        </div>
      </div>

      {/* ---------- description ---------- */}
      <section aria-labelledby="description-heading" className="scroll-mt-28">
        <h2 id="description-heading" className="text-2xl font-extrabold tracking-tight text-foreground">
          Description
        </h2>
        <p className="mt-4 max-w-3xl text-[15px] leading-8 whitespace-pre-line text-muted-foreground">
          {listing.description || "The seller hasn't added a description for this item yet."}
        </p>
      </section>

      {/* ---------- product reviews ---------- */}
      <ReviewsSection
        items={reviews?.items ?? []}
        average={reviews?.average ?? 0}
        count={reviews?.count ?? 0}
        error={reviewsError}
        title="Product reviews"
      />

      {/* ---------- seller reviews (separate from the product) ---------- */}
      <SellerReviews sellerId={listing.sellerId} sellerName={sellerName} />
    </div>
  );
}
