"use client";

/**
 * Add listing: POST /addListing. New listings always start in `pending` and
 * only appear publicly after admin moderation, so success redirects to
 * /dashboard/listings?created=1 where a banner explains that.
 *
 * Free plan: every approved seller gets 3 free listing slots (pending,
 * approved, sold and withdrawn listings count; rejected ones free a slot;
 * Premium is unlimited). The server enforces this and answers 403 with
 * `code: "LISTING_LIMIT_REACHED"` — the UI shows the real remaining slots
 * from /sellerDashboardStats and opens a Premium dialog on that error.
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Crown, Info, Sparkles } from "lucide-react";
import { toast } from "@heroui/react";
import { ApiError } from "@/lib/menu-api";
import { createListing, fetchSellerStats, type FreeSlots, type ListingInput } from "@/lib/marketplace-api";
import DashboardPageHeader from "@/components/dashboard/DashboardPageHeader";
import ListingForm from "@/components/dashboard/seller/ListingForm";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { RoleGuard, useDashboardUser } from "@/components/dashboard/dashboard-user";

const inputFocus =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

function NewListingContent() {
  const router = useRouter();
  const user = useDashboardUser();
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [limitHit, setLimitHit] = useState(false);
  const [slots, setSlots] = useState<FreeSlots | null>(null);

  // Refresh the slot counter on mount and after every successful/failed submit
  // attempt so it always reflects the server's own count.
  useEffect(() => {
    const ac = new AbortController();
    fetchSellerStats(ac.signal)
      .then((s) => {
        if (ac.signal.aborted) return;
        if (s.freeSlots) setSlots(s.freeSlots);
      })
      .catch(() => {
        /* Slot counter is a hint only — /addListing stays the source of truth. */
      });
    return () => ac.abort();
  }, [user.id]);

  async function handleCreate(input: ListingInput) {
    if (submitting) return;
    setSubmitting(true);
    setServerError(null);
    try {
      await createListing(input);
      toast.success("Listing submitted for review", {
        description: "An admin will approve it before it appears in the marketplace.",
      });
      router.push("/dashboard/listings?created=1");
    } catch (e) {
      const message = e instanceof ApiError ? e.message : "Couldn't create the listing.";
      setServerError(message);
      if (e instanceof ApiError && e.status === 403 && (e.code === "LISTING_LIMIT_REACHED" || /limit|premium/i.test(message))) {
        setLimitHit(true);
        const d = e.data;
        if (d && typeof d.used === "number") {
          setSlots({
            used: d.used,
            limit: Number(d.limit) || 3,
            remaining: typeof d.remaining === "number" ? d.remaining : 0,
            premium: d.premium === true,
          });
        }
      } else {
        toast.danger("Couldn't create the listing", { description: message });
      }
      setSubmitting(false);
    }
  }

  const slotLabel = slots
    ? slots.premium
      ? "Premium plan — unlimited listings"
      : `${slots.remaining ?? Math.max(0, slots.limit - slots.used)} of ${slots.limit} free listing${
          slots.limit === 1 ? "" : "s"
        } remaining (${slots.used} used)`
    : null;

  return (
    <>
      <DashboardPageHeader
        title="Add Listing"
        description="Fill in the details below. Every new listing is reviewed by an admin before it goes live."
        action={
          <Link
            href="/dashboard/listings"
            className={`inline-flex h-11 items-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-bold text-foreground transition-colors hover:bg-muted ${inputFocus}`}
          >
            <ArrowLeft className="size-4" aria-hidden="true" /> My listings
          </Link>
        }
      />

      {slotLabel ? (
        <div
          role="status"
          className={`mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm font-semibold ${
            slots?.premium
              ? "border-secondary/40 bg-secondary/10 text-secondary"
              : (slots?.remaining ?? 1) > 0
                ? "border-border bg-card text-muted-foreground"
                : "border-[#EAB308]/50 bg-[#EAB308]/10 text-[#A16207]"
          }`}
        >
          <span className="inline-flex items-center gap-2">
            {slots?.premium ? (
              <Sparkles className="size-4" aria-hidden="true" />
            ) : (
              <Info className="size-4" aria-hidden="true" />
            )}
            {slotLabel}
          </span>
          {!slots?.premium ? (
            <Link href="/dashboard/subscription" className={`text-xs font-bold text-primary underline-offset-4 hover:underline ${inputFocus}`}>
              Upgrade to Premium
            </Link>
          ) : null}
        </div>
      ) : null}

      <ListingForm
        submitLabel="Submit for review"
        submitting={submitting}
        serverError={serverError}
        onSubmit={(input) => void handleCreate(input)}
      />

      {/* Free-limit reached: explain the 3-listing rule and point to Premium. */}
      <Dialog open={limitHit} onOpenChange={setLimitHit}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Crown className="size-5 text-secondary" aria-hidden="true" /> Free listing limit reached
            </DialogTitle>
            <DialogDescription>
              The free plan includes 3 listings per seller. Pending, approved, sold and withdrawn listings count
              toward the 3 — rejected listings do not. Upgrade to Premium for unlimited listings.
            </DialogDescription>
          </DialogHeader>
          <p className="rounded-xl border border-border bg-muted/40 px-3.5 py-3 text-sm leading-6 text-muted-foreground">
            {slots
              ? `You are using ${slots.used} of ${slots.limit} free listings. Premium is billed monthly through Stripe and activates after admin approval.`
              : "Premium is billed monthly through Stripe and activates after admin approval."}
          </p>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setLimitHit(false)}>
              Maybe later
            </Button>
            <Link
              href="/dashboard/subscription"
              onClick={() => setLimitHit(false)}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary px-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/80 ${inputFocus}`}
            >
              <Sparkles className="size-4" aria-hidden="true" /> View Premium
            </Link>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export default function NewListingPage() {
  return (
    <RoleGuard allow={["seller"]}>
      <NewListingContent />
    </RoleGuard>
  );
}
