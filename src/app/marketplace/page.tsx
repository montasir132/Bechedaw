import { Suspense } from "react";
import type { Metadata } from "next";
import { PageHero } from "@/components/page-hero";
import MarketplaceBrowser from "@/components/marketplace/MarketplaceBrowser";

export const metadata: Metadata = {
  title: "Marketplace | Bechedaw.com",
  description:
    "Browse pre-owned listings on Bechedaw — filter by category, condition, location and price, and buy securely.",
};

function BrowserSkeleton() {
  return (
    <div className="mt-8 space-y-6" role="status" aria-label="Loading marketplace">
      <div className="h-44 animate-pulse rounded-2xl border border-border bg-card" />
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 12 }, (_, i) => (
          <div key={i} className="overflow-hidden rounded-2xl border border-border bg-card" aria-hidden="true">
            <div className="aspect-[4/3] animate-pulse bg-muted" />
            <div className="space-y-2.5 p-4">
              <div className="h-3 w-20 animate-pulse rounded bg-muted" />
              <div className="h-4 w-full animate-pulse rounded bg-muted" />
              <div className="h-4 w-2/3 animate-pulse rounded bg-muted" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function MarketplacePage() {
  return (
    <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
      <PageHero
        eyebrow="Marketplace"
        title="Browse the Marketplace"
        description="Every listing is moderated and every seller is reviewed — filter down to exactly what you're looking for."
      />
      <Suspense fallback={<BrowserSkeleton />}>
        <MarketplaceBrowser />
      </Suspense>
    </main>
  );
}
