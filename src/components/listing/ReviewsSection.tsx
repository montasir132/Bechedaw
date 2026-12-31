"use client";

/** Listing reviews: average summary, star list, empty/error states, "show more". */

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MessageSquareText, RefreshCw, Star, TriangleAlert } from "lucide-react";
import { formatDate, type Review } from "@/lib/marketplace-api";
import { Button } from "@/components/ui/button";

const INITIAL_VISIBLE = 6;

interface ReviewsSectionProps {
  items: Review[];
  average: number;
  count: number;
  error: string | null;
  title?: string;
}

export function Stars({ value, label }: { value: number; label?: string }) {
  const rounded = Math.round(value);
  return (
    <span
      className="inline-flex items-center gap-0.5"
      role="img"
      aria-label={label ?? `Rated ${value} out of 5`}
    >
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          className={`size-4 ${i <= rounded ? "fill-secondary text-secondary" : "text-muted-foreground/50"}`}
          aria-hidden="true"
        />
      ))}
    </span>
  );
}

export default function ReviewsSection({ items, average, count, error, title = "Reviews" }: ReviewsSectionProps) {
  const router = useRouter();
  const [visible, setVisible] = useState(INITIAL_VISIBLE);

  return (
    <section aria-labelledby="reviews-heading" className="scroll-mt-28">
      <div className="flex flex-wrap items-center gap-4">
        <h2 id="reviews-heading" className="text-2xl font-extrabold tracking-tight text-foreground">
          {title}
        </h2>
        <span className="rounded-full bg-pink-light px-3 py-1 text-xs font-bold text-primary">
          {count} {count === 1 ? "review" : "reviews"}
        </span>
      </div>

      {/* ---------- error + retry ---------- */}
      {error && (
        <div
          role="alert"
          className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl border border-dashed border-danger/50 bg-danger/5 p-4 text-sm"
        >
          <span className="inline-flex items-center gap-2 font-bold text-danger">
            <TriangleAlert className="size-4" aria-hidden="true" />
            {error}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-1.5 rounded-full"
            onClick={() => router.refresh()}
          >
            <RefreshCw className="size-3.5" aria-hidden="true" />
            Retry
          </Button>
        </div>
      )}

      {/* ---------- empty ---------- */}
      {!error && items.length === 0 && (
        <div className="mt-4 flex flex-col items-center rounded-2xl border border-dashed border-border bg-card px-6 py-10 text-center">
          <MessageSquareText className="size-8 text-muted-foreground" aria-hidden="true" />
          <p className="mt-3 font-bold">No reviews yet</p>
          <p className="mt-1 max-w-md text-sm text-muted-foreground">
            Reviews come from verified purchases — buy this item and be the first to share your
            experience.
          </p>
        </div>
      )}

      {/* ---------- summary + list ---------- */}
      {!error && items.length > 0 && (
        <div className="mt-4 grid gap-6 lg:grid-cols-[220px_1fr]">
          <div className="h-fit rounded-2xl border border-border bg-card p-5 text-center shadow-[var(--shadow)]">
            <p className="text-5xl font-extrabold text-foreground tabular-nums">
              {(count > 0 ? average : 0).toFixed(1)}
            </p>
            <div className="mt-2 flex justify-center">
              <Stars value={count > 0 ? average : 0} />
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              based on {count} {count === 1 ? "review" : "reviews"}
            </p>
          </div>

          <ul className="space-y-4">
            {items.slice(0, visible).map((review) => (
              <li key={review.id} className="rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow)] sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <span
                      aria-hidden="true"
                      className="grid size-9 shrink-0 place-items-center rounded-full bg-pink-light text-sm font-extrabold text-primary"
                    >
                      {(review.reviewerName ?? "B").charAt(0).toUpperCase()}
                    </span>
                    <div>
                      <p className="text-sm font-bold text-foreground">
                        {review.reviewerName || "Bechedaw buyer"}
                      </p>
                      <p className="text-xs text-muted-foreground">{formatDate(review.createdAt)}</p>
                    </div>
                  </div>
                  <Stars value={review.rating} />
                </div>
                {review.comment && (
                  <p className="mt-3 text-[15px] leading-7 text-muted-foreground">{review.comment}</p>
                )}
                {review.reply ? (
                  <div className="mt-3 rounded-xl border border-border bg-muted/40 p-3">
                    <p className="text-xs font-extrabold text-primary">Seller replied</p>
                    <p className="mt-1 text-sm leading-6 text-muted-foreground">{review.reply}</p>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>

          {items.length > visible && (
            <div className="lg:col-start-2">
              <Button
                type="button"
                variant="outline"
                className="rounded-full font-semibold"
                onClick={() => setVisible((v) => v + INITIAL_VISIBLE)}
              >
                Show more reviews ({items.length - visible} remaining)
              </Button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
