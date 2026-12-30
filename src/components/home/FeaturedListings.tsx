"use client";

/**
 * Homepage "Featured listings" — fetches `fetchFeaturedListings(8)` on the
 * client with loading skeleton, error + retry and empty states.
 */

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, PackageOpen, RefreshCw, TriangleAlert } from "lucide-react";
import { fetchFeaturedListings, type Listing } from "@/lib/marketplace-api";
import { ApiError } from "@/lib/menu-api";
import ListingCard from "@/components/marketplace/ListingCard";
import { Button } from "@/components/ui/button";

type State =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ok"; items: Listing[] };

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

export default function FeaturedListings() {
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  const load = useCallback((signal: AbortSignal) => {
    fetchFeaturedListings(8, signal)
      .then((items) => {
        if (!signal.aborted) setState({ status: "ok", items });
      })
      .catch((err: unknown) => {
        if (signal.aborted || (err instanceof DOMException && err.name === "AbortError")) return;
        setState({
          status: "error",
          message: err instanceof ApiError ? err.message : "Couldn't load featured listings.",
        });
      });
  }, []);

  useEffect(() => {
    const ac = new AbortController();
    load(ac.signal);
    return () => ac.abort();
  }, [load, attempt]);

  return (
    <section aria-labelledby="featured-heading" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      {/* ---------- section header ---------- */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-2 rounded-full bg-pink-light px-4 py-1.5 text-sm font-semibold text-primary">
            Featured
          </span>
          <h2
            id="featured-heading"
            className="mt-4 text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl"
          >
            Handpicked <span className="text-primary">Right Now</span>
          </h2>
          <p className="mt-3 text-base leading-relaxed text-muted-foreground">
            Fresh, moderated listings our community is watching — from electronics to furniture.
          </p>
        </div>
        <Link
          href="/marketplace"
          className="group inline-flex items-center gap-2 text-sm font-bold text-primary hover:underline"
        >
          Browse all listings
          <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
        </Link>
      </div>

      {/* ---------- states ---------- */}
      <div className="mt-8">
        {state.status === "loading" && (
          <div
            className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
            role="status"
            aria-label="Loading featured listings"
          >
            {Array.from({ length: 8 }, (_, i) => (
              <CardSkeleton key={i} />
            ))}
          </div>
        )}

        {state.status === "error" && (
          <div className="flex flex-col items-center rounded-2xl border border-dashed border-border bg-card px-6 py-12 text-center">
            <TriangleAlert className="size-8 text-warning" aria-hidden="true" />
            <p className="mt-3 font-bold">Couldn&apos;t load featured listings</p>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">{state.message}</p>
            <Button
              variant="outline"
              className="mt-5 gap-2 rounded-full border-primary/40 font-semibold text-primary hover:border-primary hover:bg-pink-light"
              onClick={() => {
                setState({ status: "loading" });
                setAttempt((a) => a + 1);
              }}
            >
              <RefreshCw className="size-4" aria-hidden="true" />
              Try again
            </Button>
          </div>
        )}

        {state.status === "ok" && state.items.length === 0 && (
          <div className="flex flex-col items-center rounded-2xl border border-dashed border-border bg-card px-6 py-12 text-center">
            <PackageOpen className="size-8 text-muted-foreground" aria-hidden="true" />
            <p className="mt-3 font-bold">No featured listings yet</p>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              Check back soon — or browse the full marketplace for everything that&apos;s live.
            </p>
            <Button
              nativeButton={false}
              className="mt-5 gap-2 rounded-full px-6 font-semibold"
              render={<Link href="/marketplace" />}
            >
              Browse Marketplace
              <ArrowRight className="size-4" aria-hidden="true" />
            </Button>
          </div>
        )}

        {state.status === "ok" && state.items.length > 0 && (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {state.items.map((listing) => (
              <ListingCard key={listing.id} listing={listing} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
