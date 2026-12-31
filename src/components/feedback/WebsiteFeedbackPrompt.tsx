"use client";

/**
 * Website feedback popup: a 5-star rating + optional comment about the SITE
 * itself (not an order). Shown to signed-in dashboard users on a 7-day
 * cooldown, tracked locally (so we don't nag) and enforced server-side
 * (POST /submitWebsiteFeedback → 201 / 429 cooldown / 400 validation).
 * "Not now" snoozes for 3 days; submitting snoozes for 7 days.
 */

import { useEffect, useRef, useState } from "react";
import { Loader2, MessageSquareHeart, Star, X } from "lucide-react";
import { toast } from "@heroui/react";
import { ApiError } from "@/lib/menu-api";
import { submitWebsiteFeedback } from "@/lib/marketplace-api";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const STORAGE_KEY = "bechedaw-website-feedback";
const SEVEN_DAYS = 7 * 24 * 60 * 60 * 1000;
const SNOOZE_MS = 3 * 24 * 60 * 60 * 1000;
const AUTO_OPEN_DELAY_MS = 7000;

type Stored = { lastSubmittedAt?: number; snoozeUntil?: number };

function readStored(): Stored {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Stored;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeStored(patch: Stored) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...readStored(), ...patch }));
  } catch {
    /* storage unavailable — the server cooldown still applies */
  }
}

function dueForPrompt(now = Date.now()): boolean {
  const s = readStored();
  if (s.lastSubmittedAt && now - s.lastSubmittedAt < SEVEN_DAYS) return false;
  if (s.snoozeUntil && now < s.snoozeUntil) return false;
  return true;
}

const RATING_LABELS: Record<number, string> = {
  1: "Poor",
  2: "Fair",
  3: "Good",
  4: "Very good",
  5: "Excellent",
};

export default function WebsiteFeedbackPrompt() {
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Auto-open once per cooldown window, after the page settles.
  useEffect(() => {
    if (!dueForPrompt()) return;
    timer.current = setTimeout(() => {
      if (dueForPrompt()) setOpen(true);
    }, AUTO_OPEN_DELAY_MS);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  function snooze(ms: number) {
    writeStored({ snoozeUntil: Date.now() + ms });
  }

  function handleOpenChange(next: boolean) {
    if (submitting) return;
    if (!next) {
      if (!done) snooze(SNOOZE_MS);
      else setOpen(false);
    } else {
      setOpen(true);
    }
  }

  async function submit() {
    if (submitting) return;
    if (rating < 1 || rating > 5) {
      setError("Pick a star rating from 1 to 5 first.");
      return;
    }
    const trimmed = comment.trim();
    if (trimmed.length > 0 && trimmed.length < 2) {
      setError("Your comment must be at least 2 characters (or leave it empty).");
      return;
    }
    if (trimmed.length > 1000) {
      setError("Your comment must be at most 1000 characters.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const msg = await submitWebsiteFeedback({
        rating,
        comment: trimmed || undefined,
        context: "dashboard-popup",
      });
      writeStored({ lastSubmittedAt: Date.now(), snoozeUntil: undefined });
      toast.success(msg || "Thanks for your feedback!");
      setDone(true);
    } catch (e) {
      if (e instanceof ApiError && e.status === 429) {
        // Server-side cooldown: remember it locally so we stop asking.
        writeStored({ lastSubmittedAt: Date.now() });
        setError(e.message);
      } else if (e instanceof ApiError && e.status === 401) {
        snooze(SEVEN_DAYS);
        setOpen(false);
      } else {
        setError(e instanceof ApiError ? e.message : "Couldn't send your feedback. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  const shown = hover || rating;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        {done ? (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <MessageSquareHeart className="size-5 text-primary" aria-hidden="true" /> Thank you!
              </DialogTitle>
              <DialogDescription>
                Your feedback helps us improve Bechedaw for everyone. You rated the site {rating} out of 5.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button type="button" onClick={() => setOpen(false)}>
                Close
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <MessageSquareHeart className="size-5 text-primary" aria-hidden="true" /> How are you finding Bechedaw?
              </DialogTitle>
              <DialogDescription>
                Rate your overall experience with the website. This is separate from reviews of products or sellers.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              <div className="flex flex-col items-center gap-1.5 rounded-2xl border border-border bg-muted/30 px-4 py-4">
                <div
                  className="flex items-center gap-1.5"
                  role="radiogroup"
                  aria-label="Website rating"
                  onMouseLeave={() => setHover(0)}
                >
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      role="radio"
                      aria-checked={rating === n}
                      aria-label={`${n} star${n === 1 ? "" : "s"} — ${RATING_LABELS[n]}`}
                      disabled={submitting}
                      onMouseEnter={() => setHover(n)}
                      onFocus={() => setHover(n)}
                      onBlur={() => setHover(0)}
                      onClick={() => {
                        setRating(n);
                        setError(null);
                      }}
                      className="rounded-lg p-1 transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:scale-95 disabled:opacity-60"
                    >
                      <Star
                        className={`size-8 transition-colors ${
                          n <= shown ? "fill-secondary text-secondary" : "text-muted-foreground/40"
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  ))}
                </div>
                <p className="h-5 text-sm font-bold text-foreground" aria-live="polite">
                  {shown > 0 ? `${shown}/5 — ${RATING_LABELS[shown]}` : "Tap a star to rate"}
                </p>
              </div>

              <label className="block space-y-1.5">
                <span className="text-sm font-bold text-foreground">
                  Anything we should improve? <span className="font-normal text-muted-foreground">(optional)</span>
                </span>
                <textarea
                  value={comment}
                  onChange={(e) => {
                    setComment(e.target.value);
                    if (error) setError(null);
                  }}
                  rows={3}
                  maxLength={1000}
                  disabled={submitting}
                  placeholder="Tell us what works well or what's confusing…"
                  className="w-full resize-y rounded-xl border border-border bg-card px-3.5 py-2.5 text-[15px] text-foreground outline-none transition placeholder:text-muted-foreground focus:border-primary focus:ring-4 focus:ring-primary/15 disabled:opacity-60"
                />
                <span className="block text-right text-xs text-muted-foreground">{comment.trim().length}/1000</span>
              </label>

              {error ? (
                <p role="alert" className="rounded-xl border border-danger/40 bg-danger/5 px-3.5 py-2.5 text-sm font-semibold text-danger">
                  {error}
                </p>
              ) : null}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={submitting}
                onClick={() => {
                  snooze(SNOOZE_MS);
                  setOpen(false);
                }}
              >
                Not now
              </Button>
              <Button type="button" disabled={submitting || rating < 1} onClick={() => void submit()} aria-busy={submitting || undefined}>
                {submitting ? (
                  <>
                    <Loader2 className="animate-spin" aria-hidden="true" /> Sending…
                  </>
                ) : (
                  "Send feedback"
                )}
              </Button>
            </DialogFooter>
          </>
        )}
        {/* Close (X) is rendered by DialogContent; it triggers onOpenChange(false) → snooze. */}
        <span className="sr-only">
          <X aria-hidden="true" />
        </span>
      </DialogContent>
    </Dialog>
  );
}
