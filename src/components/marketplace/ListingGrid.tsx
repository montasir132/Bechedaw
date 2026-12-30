"use client";

/**
 * Marketplace results area: responsive listing grid + skeleton, error and
 * empty states (shared by the browse page).
 */

import Link from "next/link";
import { ArrowRight, PackageOpen, RefreshCw, TriangleAlert } from "lucide-react";
import type { Listing } from "@/lib/marketplace-api";
import { Button } from "@/components/ui/button";
import ListingCard from "./ListingCard";

const PAGE_SKELETONS = 12;

interface ListingGridProps {
  status: "loading" | "error" | "ok";
  error: string;
  items: Listing[];
  onRetry: () => void;
  hasActiveFilters: boolean;
  onClear: () => void;
}

function CardSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card" aria-hidden="true">
      <div className="aspect-[4/3] animate-pulse bg-muted" />
      <div className="space-y-2.5 p-4">
        <div className="h-3 w-20 animate-pulse rounded bg-muted" />
        <div className="h-4 w-full animate-pulse rounded bg-muted" />
        <div className="h-4 w-2/3 animate-pulse rounded bg-muted" />
        <div className="h-5 w-24 animate-pulse rounded bg-muted" />
      </div>
    </div>
  );
}

export default function ListingGrid({
  status,
  error,
  items,
  onRetry,
  hasActiveFilters,
  onClear,
}: ListingGridProps) {
  if (status === "loading") {
    return (
      <div
        className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
        role="status"
        aria-label="Loading listings"
      >
        {Array.from({ length: PAGE_SKELETONS }, (_, i) => (
          <CardSkeleton key={i} />
        ))}
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="flex flex-col items-center rounded-2xl border border-dashed border-border bg-card px-6 py-14 text-center">
        <TriangleAlert className="size-8 text-warning" aria-hidden="true" />
        <p className="mt-3 font-bold">Couldn&apos;t load listings</p>
        <p className="mt-1 max-w-md text-sm text-muted-foreground">{error}</p>
        <Button
          variant="outline"
          className="mt-5 gap-2 rounded-full border-primary/40 font-semibold text-primary hover:border-primary hover:bg-pink-light"
          onClick={onRetry}
        >
          <RefreshCw className="size-4" aria-hidden="true" />
          Try again
        </Button>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center rounded-2xl border border-dashed border-border bg-card px-6 py-14 text-center">
        <PackageOpen className="size-8 text-muted-foreground" aria-hidden="true" />
        <p className="mt-3 font-bold">No listings match your filters</p>
        <p className="mt-1 max-w-md text-sm text-muted-foreground">
          Try widening the price range, clearing the location, or searching for something else.
        </p>
        {hasActiveFilters ? (
          <Button
            variant="outline"
            className="mt-5 gap-2 rounded-full border-primary/40 font-semibold text-primary hover:border-primary hover:bg-pink-light"
            onClick={onClear}
          >
            Clear filters
          </Button>
        ) : (
          <Button
            nativeButton={false}
            className="mt-5 gap-2 rounded-full px-6 font-semibold"
            render={<Link href="/marketplace" />}
          >
            Browse everything
            <ArrowRight className="size-4" aria-hidden="true" />
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {items.map((listing) => (
        <ListingCard key={listing.id} listing={listing} />
      ))}
    </div>
  );
}
