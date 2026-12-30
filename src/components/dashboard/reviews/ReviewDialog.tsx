"use client";

/**
 * Shared review composer: star picker + comment, used to CREATE a review from
 * the orders page (addReview) and to EDIT one from the reviews page
 * (updateReview). Validation mirrors the API: rating 1-5, comment 2-1000.
 */

import { useEffect, useState } from "react";
import { Loader2, Star } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "cn";

const inputClass =
  "w-full rounded-xl border border-border bg-card px-3.5 text-[15px] text-foreground outline-none transition placeholder:text-muted-foreground focus:border-primary focus:ring-4 focus:ring-primary/15";

/** Read-only star row (reviews list / detail rows). */
export function Stars({ value, className, size = "size-4" }: { value: number; className?: string; size?: string }) {
  const rounded = Math.round(value);
  return (
    <span
      className={cn("inline-flex items-center gap-0.5", className)}
      role="img"
      aria-label={`Rated ${value} out of 5 stars`}
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          aria-hidden="true"
          className={cn(size, n <= rounded ? "fill-secondary text-secondary" : "text-muted-foreground/40")}
        />
      ))}
    </span>
  );
}

interface ReviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  initialRating?: number;
  initialComment?: string;
  submitting?: boolean;
  /** Server validation error (already human-readable). */
  error?: string | null;
  onSubmit: (rating: number, comment: string) => void;
}

export default function ReviewDialog({
  open,
  onOpenChange,
  title,
  description,
  initialRating = 0,
  initialComment = "",
  submitting = false,
  error,
  onSubmit,
}: ReviewDialogProps) {
  const [rating, setRating] = useState(initialRating);
  const [comment, setComment] = useState(initialComment);
  const [fieldError, setFieldError] = useState("");

  // Re-seed the form every time the dialog opens (edit starts from the old
  // value). Deferred past the open commit so nothing is written to state
  // synchronously inside the effect body.
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => {
      setRating(initialRating);
      setComment(initialComment);
      setFieldError("");
    }, 50);
    return () => clearTimeout(t);
  }, [open, initialRating, initialComment]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    const trimmed = comment.trim();
    if (rating < 1 || rating > 5) {
      setFieldError("Pick a star rating before submitting.");
      return;
    }
    if (trimmed.length < 2) {
      setFieldError("Please write at least 2 characters.");
      return;
    }
    setFieldError("");
    onSubmit(rating, trimmed);
  }

  const message = fieldError || error;

  return (
    <Dialog open={open} onOpenChange={(next) => !submitting && onOpenChange(next)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description ? <DialogDescription>{description}</DialogDescription> : null}
        </DialogHeader>

        <form onSubmit={submit} className="space-y-4">
          {/* Star picker */}
          <div>
            <span id="review-rating-label" className="text-sm font-bold text-foreground">
              Your rating
            </span>
            <div className="mt-2 flex items-center gap-1" role="group" aria-labelledby="review-rating-label">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setRating(n)}
                  aria-pressed={rating === n}
                  aria-label={`${n} star${n === 1 ? "" : "s"}`}
                  className="rounded-md p-1 transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <Star
                    aria-hidden="true"
                    className={cn(
                      "size-7 transition-colors",
                      n <= rating ? "fill-secondary text-secondary" : "text-muted-foreground/40"
                    )}
                  />
                </button>
              ))}
              {rating > 0 ? (
                <span className="ml-2 text-sm font-bold text-muted-foreground">{rating}/5</span>
              ) : null}
            </div>
          </div>

          {/* Comment */}
          <label className="block space-y-1.5">
            <span className="text-sm font-bold text-foreground">Comment</span>
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={4}
              maxLength={1000}
              placeholder="How was the item and the seller?"
              className={`${inputClass} resize-y py-2.5`}
            />
            <span className="block text-right text-xs text-muted-foreground">{comment.trim().length}/1000</span>
          </label>

          {message ? (
            <p role="alert" className="rounded-xl border border-danger/40 bg-danger/5 px-3 py-2 text-sm font-semibold text-danger">
              {message}
            </p>
          ) : null}

          <DialogFooter>
            <Button type="button" variant="outline" disabled={submitting} onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting} aria-busy={submitting || undefined}>
              {submitting ? (
                <>
                  <Loader2 className="animate-spin" aria-hidden="true" /> Saving…
                </>
              ) : (
                "Submit review"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
