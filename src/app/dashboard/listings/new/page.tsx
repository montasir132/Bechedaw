"use client";

/**
 * Add listing: POST /addListing. New listings always start in `pending` and
 * only appear publicly after admin moderation, so success redirects to
 * /dashboard/listings?created=1 where a banner explains that.
 */

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { toast } from "@heroui/react";
import { ApiError } from "@/lib/menu-api";
import { createListing, type ListingInput } from "@/lib/marketplace-api";
import DashboardPageHeader from "@/components/dashboard/DashboardPageHeader";
import ListingForm from "@/components/dashboard/seller/ListingForm";
import { RoleGuard } from "@/components/dashboard/dashboard-user";

function NewListingContent() {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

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
      toast.danger("Couldn't create the listing", { description: message });
      setSubmitting(false);
    }
  }

  return (
    <>
      <DashboardPageHeader
        title="Add Listing"
        description="Fill in the details below. Every new listing is reviewed by an admin before it goes live."
        action={
          <Link
            href="/dashboard/listings"
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-bold text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <ArrowLeft className="size-4" aria-hidden="true" /> My listings
          </Link>
        }
      />

      <ListingForm
        submitLabel="Submit for review"
        submitting={submitting}
        serverError={serverError}
        onSubmit={(input) => void handleCreate(input)}
      />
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
