"use client";

/**
 * Marketplace browse experience. All filter state lives in the URL search
 * params (shareable links, back/forward works), text inputs are debounced into
 * the URL, and results come from `fetchListings` + `fetchCategories`.
 * Wrapped in <Suspense> by the page because useSearchParams requires it.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  fetchCategories,
  fetchListings,
  type Category,
  type Listing,
  type ListingQuery,
  type PageResult,
} from "@/lib/marketplace-api";
import { ApiError } from "@/lib/menu-api";
import ListingGrid from "./ListingGrid";
import MarketplaceFilters, { type FilterValues } from "./MarketplaceFilters";
import MarketplacePagination from "./MarketplacePagination";
import { PAGE_SIZE, SORT_VALUES } from "./marketplace-data";

type ListState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ok"; result: PageResult<Listing> };

type CatState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ok"; items: Category[] };

const DEBOUNCE_MS = 450;
const num = (v: string) => (v === "" ? "" : Number(v));

export default function MarketplaceBrowser() {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();

  // ---------- URL-driven state ----------
  const search = sp.get("search") ?? "";
  const category = sp.get("category") ?? "";
  const condition = sp.get("condition") ?? "";
  const location = sp.get("location") ?? "";
  const minPrice = sp.get("minPrice") ?? "";
  const maxPrice = sp.get("maxPrice") ?? "";
  const sort = sp.get("sort") ?? "newest";
  const page = Math.max(1, Number(sp.get("page")) || 1);

  // ---------- local input state (flushed into the URL) ----------
  const [values, setValues] = useState<FilterValues>({
    search,
    location,
    minPrice,
    maxPrice,
  });
  const onValuesChange = useCallback((patch: Partial<FilterValues>) => {
    setValues((prev) => ({ ...prev, ...patch }));
  }, []);

  const push = useCallback(
    (patch: Record<string, string>, opts?: { keepPage?: boolean }) => {
      const next = new URLSearchParams(sp.toString());
      for (const [k, v] of Object.entries(patch)) {
        if (v) next.set(k, v);
        else next.delete(k);
      }
      if (!opts?.keepPage) next.delete("page");
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [sp, router, pathname],
  );

  /** Writes every local input into the URL (no-op when already in sync). */
  const flush = useCallback(() => {
    const patch: Record<string, string> = {};
    const nextSearch = values.search.trim();
    const nextLocation = values.location.trim();
    if (nextSearch !== search) patch.search = nextSearch;
    if (nextLocation !== location) patch.location = nextLocation;
    if (values.minPrice !== minPrice) patch.minPrice = values.minPrice;
    if (values.maxPrice !== maxPrice) patch.maxPrice = values.maxPrice;
    if (Object.keys(patch).length > 0) push(patch);
  }, [values, search, location, minPrice, maxPrice, push]);

  // Debounced flush of the text inputs.
  useEffect(() => {
    const t = setTimeout(flush, DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [flush]);

  const onSelectChange = useCallback(
    (key: "category" | "condition" | "sort", value: string) => push({ [key]: value }),
    [push],
  );

  const clearFilters = useCallback(() => {
    setValues({ search: "", location: "", minPrice: "", maxPrice: "" });
    router.replace(pathname, { scroll: false });
  }, [router, pathname]);

  const hasActiveFilters =
    Boolean(search || category || condition || location || minPrice || maxPrice) ||
    values.search.trim() !== "" ||
    values.location.trim() !== "" ||
    values.minPrice !== "" ||
    values.maxPrice !== "";

  // ---------- listings ----------
  const query = useMemo<ListingQuery>(
    () => ({
      search: search || undefined,
      category: category || undefined,
      condition: condition || undefined,
      location: location || undefined,
      minPrice: num(minPrice),
      maxPrice: num(maxPrice),
      sort: (SORT_VALUES as readonly string[]).includes(sort) ? (sort as ListingQuery["sort"]) : "newest",
      page,
      limit: PAGE_SIZE,
    }),
    [search, category, condition, location, minPrice, maxPrice, sort, page],
  );

  const [listState, setListState] = useState<ListState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  // `query` is memoized on the URL params, so it only changes when the search
  // actually changes. Loading is set by the caller (mount / retry handler),
  // never synchronously inside this effect.
  useEffect(() => {
    const ac = new AbortController();
    fetchListings(query, ac.signal)
      .then((result) => {
        if (!ac.signal.aborted) setListState({ status: "ok", result });
      })
      .catch((err: unknown) => {
        if (ac.signal.aborted || (err instanceof DOMException && err.name === "AbortError")) return;
        setListState({
          status: "error",
          message: err instanceof ApiError ? err.message : "Couldn't load listings right now.",
        });
      });
    return () => ac.abort();
  }, [query, attempt]);

  // ---------- categories (for the filter select) ----------
  const [catState, setCatState] = useState<CatState>({ status: "loading" });
  const [catAttempt, setCatAttempt] = useState(0);

  useEffect(() => {
    const ac = new AbortController();
    fetchCategories(ac.signal)
      .then((items) => {
        if (!ac.signal.aborted) setCatState({ status: "ok", items });
      })
      .catch((err: unknown) => {
        if (ac.signal.aborted || (err instanceof DOMException && err.name === "AbortError")) return;
        setCatState({
          status: "error",
          message: err instanceof ApiError ? err.message : "Couldn't load categories.",
        });
      });
    return () => ac.abort();
  }, [catAttempt]);

  // ---------- paging ----------
  const goToPage = useCallback(
    (p: number) => push({ page: String(p) }, { keepPage: true }),
    [push],
  );

  // Keep the form inputs aligned when the URL is changed externally
  // (category chips, browser back/forward) — but never while the user is typing.
  const dirty =
    values.search.trim() !== search ||
    values.location.trim() !== location ||
    values.minPrice !== minPrice ||
    values.maxPrice !== maxPrice;
  const lastUrlRef = useRef({ search, location, minPrice, maxPrice });
  useEffect(() => {
    const prev = lastUrlRef.current;
    lastUrlRef.current = { search, location, minPrice, maxPrice };
    if (dirty) return; // user has unsaved input — the debounce will reconcile
    if (
      prev.search !== search ||
      prev.location !== location ||
      prev.minPrice !== minPrice ||
      prev.maxPrice !== maxPrice
    ) {
      setValues({ search, location, minPrice, maxPrice });
    }
  }, [search, location, minPrice, maxPrice, dirty]);

  // ---------- render ----------
  const result = listState.status === "ok" ? listState.result : null;
  const total = result?.total ?? null;
  const start = total && total > 0 ? (page - 1) * PAGE_SIZE + 1 : 0;
  const end = total ? Math.min(page * PAGE_SIZE, total) : 0;

  return (
    <div className="mt-8">
      <MarketplaceFilters
        categories={catState.status === "ok" ? catState.items : []}
        categoriesStatus={catState.status}
        onRetryCategories={() => {
          setCatState({ status: "loading" });
          setCatAttempt((a) => a + 1);
        }}
        values={values}
        onValuesChange={onValuesChange}
        onFlush={flush}
        category={category}
        condition={condition}
        sort={sort}
        onSelectChange={onSelectChange}
        onClear={clearFilters}
        hasActiveFilters={hasActiveFilters}
      />

      {/* ---------- result count ---------- */}
      <p className="mt-6 text-sm text-muted-foreground" role="status" aria-live="polite">
        {listState.status === "loading" && "Loading listings…"}
        {listState.status === "error" && "Listings unavailable."}
        {listState.status === "ok" &&
          (total === 0
            ? "No listings found."
            : total !== null
              ? `Showing ${start}–${end} of ${total} listing${total === 1 ? "" : "s"}${search ? ` for “${search}”` : ""}`
              : `Showing ${result?.items.length ?? 0} listing${(result?.items.length ?? 0) === 1 ? "" : "s"}`)}
      </p>

      <div className="mt-3">
        <ListingGrid
          status={listState.status}
          error={listState.status === "error" ? listState.message : ""}
          items={result?.items ?? []}
          onRetry={() => {
            setListState({ status: "loading" });
            setAttempt((a) => a + 1);
          }}
          hasActiveFilters={hasActiveFilters}
          onClear={clearFilters}
        />
      </div>

      {result && (
        <MarketplacePagination page={page} totalPages={result.totalPages} onPage={goToPage} />
      )}
    </div>
  );
}
