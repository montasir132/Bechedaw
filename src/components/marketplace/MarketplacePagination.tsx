"use client";

/** Prev/Next + windowed page numbers for the marketplace results. */

import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

interface MarketplacePaginationProps {
  page: number;
  totalPages: number | null;
  onPage: (page: number) => void;
}

/** Up to 5 page numbers centred on the current page, always with 1 and last. */
function pageWindow(page: number, totalPages: number): number[] {
  const pages = new Set<number>([1, totalPages]);
  const start = Math.max(2, Math.min(page - 1, totalPages - 3));
  const end = Math.min(totalPages - 1, Math.max(page + 1, 4));
  for (let p = start; p <= end; p++) pages.add(p);
  return [...pages].sort((a, b) => a - b);
}

export default function MarketplacePagination({ page, totalPages, onPage }: MarketplacePaginationProps) {
  if (!totalPages || totalPages <= 1) return null;

  const pages = pageWindow(page, totalPages);
  const go = (p: number) => {
    const clamped = Math.min(Math.max(1, p), totalPages);
    if (clamped !== page) onPage(clamped);
  };

  const itemCls = (active: boolean) =>
    `inline-flex size-10 items-center justify-center rounded-xl border text-sm font-bold transition-colors ${
      active
        ? "border-primary bg-primary text-white"
        : "border-border bg-card text-foreground hover:bg-pink-light hover:text-primary"
    }`;

  return (
    <nav aria-label="Marketplace pagination" className="mt-8 flex flex-wrap items-center justify-center gap-2">
      <Button
        type="button"
        variant="outline"
        disabled={page <= 1}
        className="gap-1 rounded-xl"
        onClick={() => go(page - 1)}
      >
        <ChevronLeft className="size-4" aria-hidden="true" />
        Previous
      </Button>

      <ul className="flex items-center gap-2">
        {pages.map((p, i) => (
          <li key={p} className="flex items-center gap-2">
            {i > 0 && p - pages[i - 1] > 1 && (
              <span aria-hidden="true" className="px-1 text-sm text-muted-foreground">
                …
              </span>
            )}
            <button
              type="button"
              aria-current={p === page ? "page" : undefined}
              aria-label={`Page ${p}`}
              onClick={() => go(p)}
              className={itemCls(p === page)}
            >
              {p}
            </button>
          </li>
        ))}
      </ul>

      <Button
        type="button"
        variant="outline"
        disabled={page >= totalPages}
        className="gap-1 rounded-xl"
        onClick={() => go(page + 1)}
      >
        Next
        <ChevronRight className="size-4" aria-hidden="true" />
      </Button>
    </nav>
  );
}
