"use client";

/**
 * Homepage categories strip — `fetchCategories()` rendered as chips linking to
 * `/marketplace?category=<name>`, with loading, error + retry and empty states.
 */

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { RefreshCw, Shapes, TriangleAlert } from "lucide-react";
import { fetchCategories, type Category } from "@/lib/marketplace-api";
import { ApiError } from "@/lib/menu-api";
import { categoryHref } from "@/components/marketplace/marketplace-data";
import { Button } from "@/components/ui/button";

type State =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ok"; items: Category[] };

export default function CategoriesStrip() {
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  const load = useCallback((signal: AbortSignal) => {
    fetchCategories(signal)
      .then((items) => {
        if (!signal.aborted) setState({ status: "ok", items });
      })
      .catch((err: unknown) => {
        if (signal.aborted || (err instanceof DOMException && err.name === "AbortError")) return;
        setState({
          status: "error",
          message: err instanceof ApiError ? err.message : "Couldn't load categories.",
        });
      });
  }, []);

  useEffect(() => {
    const ac = new AbortController();
    load(ac.signal);
    return () => ac.abort();
  }, [load, attempt]);

  // Nothing to show for an empty result — the section hides itself.
  if (state.status === "ok" && state.items.length === 0) return null;

  return (
    <section aria-labelledby="categories-heading" className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <h2
          id="categories-heading"
          className="text-sm font-bold tracking-wide text-muted-foreground uppercase"
        >
          Shop by category
        </h2>

        {state.status === "loading" && (
          <div className="flex flex-wrap gap-2.5" role="status" aria-label="Loading categories">
            {Array.from({ length: 6 }, (_, i) => (
              <span
                key={i}
                className="h-9 w-28 animate-pulse rounded-full border border-border bg-card"
                aria-hidden="true"
              />
            ))}
          </div>
        )}

        {state.status === "error" && (
          <div className="flex flex-wrap items-center gap-3 text-sm" role="alert">
            <span className="inline-flex items-center gap-2 font-semibold text-danger">
              <TriangleAlert className="size-4" aria-hidden="true" />
              {state.message}
            </span>
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5 rounded-full"
              onClick={() => {
                setState({ status: "loading" });
                setAttempt((a) => a + 1);
              }}
            >
              <RefreshCw className="size-3.5" aria-hidden="true" />
              Retry
            </Button>
          </div>
        )}

        {state.status === "ok" && (
          <ul className="flex flex-wrap gap-2.5">
            {state.items.map((cat) => (
              <li key={cat.id}>
                <Link
                  href={categoryHref(cat.name)}
                  className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground shadow-[var(--shadow)] transition-colors hover:border-primary/50 hover:bg-pink-light hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <Shapes className="size-3.5 text-primary" aria-hidden="true" />
                  {cat.name}
                  {typeof cat.listingCount === "number" && cat.listingCount > 0 && (
                    <span className="text-xs font-bold text-muted-foreground">{cat.listingCount}</span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
