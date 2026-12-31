"use client";

import Link from "next/link";
import { Eye, MapPin, Package, Star } from "lucide-react";
import { formatPrice, type Listing } from "@/lib/marketplace-api";
import { CONDITION_LABELS, CONDITION_TONES } from "./marketplace-data";
import { VelocityTilt } from "@/components/shared/motion-primitives";

interface ListingCardProps {
  listing: Listing;
  /** Passed to next/link — lets a grid opt out of motion/hover effects later. */
  className?: string;
}

/**
 * Shared listing card used by the homepage "Featured listings" grid and the
 * marketplace browse grid. Images are arbitrary seller URLs, so a plain <img>
 * is used (next/image only allows images.unsplash.com).
 */
export default function ListingCard({ listing, className }: ListingCardProps) {
  const rated = listing.rating.count > 0;

  return (
    <VelocityTilt className="h-full">
    <Link
      href={`/listing/${listing.id}`}
      className={`group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-[var(--shadow)] transition-all duration-200 hover:-translate-y-1 hover:border-primary/40 hover:shadow-[0_12px_28px_rgba(22,101,52,0.14)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${className ?? ""}`}
    >
      {/* ---------- image ---------- */}
      <div className="relative aspect-[4/3] overflow-hidden bg-muted">
        {listing.image ? (
          <img
            src={listing.image}
            alt={listing.title}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center" role="img" aria-label={`${listing.title} (no photo)`}>
            <Package className="size-9 text-muted-foreground" aria-hidden="true" />
          </div>
        )}

        <span
          className={`absolute top-3 left-3 rounded-full px-2.5 py-1 text-xs font-bold shadow-sm ${CONDITION_TONES[listing.condition]}`}
        >
          {CONDITION_LABELS[listing.condition]}
        </span>

        {listing.isFeatured && (
          <span className="absolute top-3 right-3 rounded-full bg-secondary px-2.5 py-1 text-xs font-bold text-secondary-foreground shadow-sm">
            Featured
          </span>
        )}
      </div>

      {/* ---------- body ---------- */}
      <div className="flex flex-1 flex-col gap-2 p-4">
        {listing.categoryName && (
          <span className="text-xs font-bold tracking-wide text-primary uppercase">
            {listing.categoryName}
          </span>
        )}

        <h3 className="line-clamp-2 text-[15px] leading-snug font-bold text-foreground transition-colors group-hover:text-primary">
          {listing.title}
        </h3>

        <p className="text-xl font-extrabold text-primary">{formatPrice(listing.price)}</p>

        <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-xs text-muted-foreground">
          {listing.location && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-3.5" aria-hidden="true" />
              {listing.location}
            </span>
          )}

          <span
            className="inline-flex items-center gap-1"
            aria-label={rated ? `Rated ${listing.rating.average} out of 5 from ${listing.rating.count} reviews` : "No reviews yet"}
          >
            <Star
              className={`size-3.5 ${rated ? "fill-secondary text-secondary" : "text-muted-foreground"}`}
              aria-hidden="true"
            />
            {rated ? `${listing.rating.average.toFixed(1)} (${listing.rating.count})` : "No reviews"}
          </span>

          <span className="inline-flex items-center gap-1">
            <Eye className="size-3.5" aria-hidden="true" />
            {listing.views}
          </span>
        </div>
      </div>
    </Link>
    </VelocityTilt>
  );
}
