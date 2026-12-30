"use client";

/** Route-level error state for a listing page: message + retry (refreshes the RSC tree). */

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, RefreshCw, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function ListingErrorState({ message }: { message: string }) {
  const router = useRouter();

  return (
    <main className="mx-auto flex min-h-[50vh] max-w-2xl flex-col items-center px-4 py-16 text-center sm:px-6">
      <span className="grid size-14 place-items-center rounded-full bg-warning/10">
        <TriangleAlert className="size-7 text-warning" aria-hidden="true" />
      </span>
      <h1 className="mt-5 text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
        We couldn&apos;t load this listing
      </h1>
      <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">{message}</p>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Button
          type="button"
          className="gap-2 rounded-full px-6 font-bold"
          onClick={() => router.refresh()}
        >
          <RefreshCw className="size-4" aria-hidden="true" />
          Try again
        </Button>
        <Button
          nativeButton={false}
          variant="outline"
          className="gap-2 rounded-full px-6 font-bold"
          render={<Link href="/marketplace" />}
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to marketplace
        </Button>
      </div>
    </main>
  );
}
