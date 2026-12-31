"use client";

/**
 * Seller reviews shown on a listing page, separate from the product reviews:
 * GET /getSellerReviews/:sellerId returns seller-type reviews only (each with
 * the seller's optional public reply). Fetched client-side after mount so the
 * listing page's server render is not blocked on a second request.
 */

import { useEffect, useState } from "react";
import { MessageSquareText, Store } from "lucide-react";
import { ApiError } from "@/lib/menu-api";
import { fetchSellerReviews, formatDate, type Review } from "@/lib/marketplace-api";
import { SkeletonHandoff } from "@/components/shared/motion-primitives";
import { Stars } from "./ReviewsSection";

interface SellerReviewsProps {
  sellerId: string | null;
  sellerName: string;
}

export default function SellerReviews({ sellerId, sellerName }: SellerReviewsProps) {
  const [data, setData] = useState<{ items: Review[]; average: number; count: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!sellerId) return;
    const ac = new AbortController();
    fetchSellerReviews(sellerId, ac.signal)
      .then((r) => {
        if (ac.signal.aborted) return;
        setData(r);
        setError(null);
      })
      .catch((e: unknown) => {
        if (ac.signal.aborted || (e as Error).name === "AbortError") return;
        setError(e instanceof ApiError ? e.message : "Couldn't load seller reviews.");
      });
    return () => ac.abort();
  }, [sellerId]);

  if (!sellerId) return null;

  return (
    <section aria-labelledby="seller-reviews-heading" className="scroll-mt-28">
      <div className="flex flex-wrap items-center gap-4">
        <h2 id="seller-reviews-heading" className="flex items-center gap-2 text-2xl font-extrabold tracking-tight text-foreground">
          <Store className="size-5 text-primary" aria-hidden="true" /> Seller reviews
        </h2>
        {data && data.count > 0 ? (
          <span className="inline-flex items-center gap-2 rounded-full bg-pink-light px-3 py-1 text-xs font-bold text-primary">
            <Stars value={data.average} /> {data.average.toFixed(1)} · {data.count} seller review
            {data.count === 1 ? "" : "s"}
          </span>
        ) : null}
      </div>

      {error ? (
        <p className="mt-4 rounded-2xl border border-dashed border-danger/50 bg-danger/5 px-4 py-3 text-sm font-semibold text-danger">
          {error}
        </p>
      ) : (
        <SkeletonHandoff
          loading={!data}
          label="Loading seller reviews"
          skeleton={
            <div className="mt-4 grid gap-4 md:grid-cols-2" aria-hidden="true">
              {[0, 1].map((i) => (
                <div key={i} className="h-28 animate-pulse rounded-2xl border border-border bg-muted/40" />
              ))}
            </div>
          }
        >
          {!data ? null : data.items.length === 0 ? (
        <div className="mt-4 flex flex-col items-center rounded-2xl border border-dashed border-border bg-card px-6 py-8 text-center">
          <MessageSquareText className="size-7 text-muted-foreground" aria-hidden="true" />
          <p className="mt-2 text-sm font-bold">No seller reviews yet</p>
          <p className="mt-1 max-w-md text-sm text-muted-foreground">
            Buyers can rate {sellerName} as a seller after confirming delivery of an order.
          </p>
        </div>
      ) : (
        <ul className="mt-4 grid gap-4 md:grid-cols-2">
          {data.items.slice(0, 4).map((review) => (
            <li key={review.id} className="rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow)] sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-foreground">{review.reviewerName || "Bechedaw buyer"}</p>
                  <p className="text-xs text-muted-foreground">{formatDate(review.createdAt)}</p>
                </div>
                <Stars value={review.rating} />
              </div>
              {review.comment ? (
                <p className="mt-3 text-[15px] leading-7 text-muted-foreground">{review.comment}</p>
              ) : null}
              {review.reply ? (
                <div className="mt-3 rounded-xl border border-border bg-muted/40 p-3">
                  <p className="text-xs font-extrabold text-primary">{sellerName} replied</p>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">{review.reply}</p>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
          )}
        </SkeletonHandoff>
      )}
    </section>
  );
}
