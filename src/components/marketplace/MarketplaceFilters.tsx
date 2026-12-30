"use client";

/**
 * Marketplace filter bar. Text inputs (search / location / price) are local
 * state owned by MarketplaceBrowser and flushed to the URL (debounced, or
 * immediately on submit); the selects are driven straight from the URL so
 * shareable links like `/marketplace?category=Electronics` always match.
 */

import type { KeyboardEvent } from "react";
import { ListFilter, RotateCcw, Search, TriangleAlert } from "lucide-react";
import type { Category } from "@/lib/marketplace-api";
import { Button } from "@/components/ui/button";
import { CONDITION_OPTIONS, SORT_OPTIONS } from "./marketplace-data";

export interface FilterValues {
  search: string;
  location: string;
  minPrice: string;
  maxPrice: string;
}

interface MarketplaceFiltersProps {
  categories: Category[];
  categoriesStatus: "loading" | "error" | "ok";
  onRetryCategories: () => void;
  values: FilterValues;
  onValuesChange: (patch: Partial<FilterValues>) => void;
  /** Immediate (debounce-bypassing) flush of the local inputs into the URL. */
  onFlush: () => void;
  category: string;
  condition: string;
  sort: string;
  onSelectChange: (key: "category" | "condition" | "sort", value: string) => void;
  onClear: () => void;
  hasActiveFilters: boolean;
}

const inputCls =
  "h-11 w-full rounded-xl border border-border bg-card px-3.5 text-[15px] outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/15";
const labelCls = "mb-1.5 block text-xs font-bold tracking-wide text-muted-foreground uppercase";

/** Only digits and a single decimal point may reach the URL / API. */
const sanitizePrice = (v: string) => v.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1");

export default function MarketplaceFilters({
  categories,
  categoriesStatus,
  onRetryCategories,
  values,
  onValuesChange,
  onFlush,
  category,
  condition,
  sort,
  onSelectChange,
  onClear,
  hasActiveFilters,
}: MarketplaceFiltersProps) {
  /** Enter in any text field applies the filters immediately. */
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      onFlush();
    }
  };

  return (
    <div
      aria-label="Filter listings"
      role="search"
      className="rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow)] sm:p-5"
    >
      <div className="mb-4 flex items-center gap-2">
        <ListFilter className="size-4 text-primary" aria-hidden="true" />
        <h2 className="text-sm font-extrabold tracking-wide text-foreground uppercase">Filters</h2>
        {hasActiveFilters && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="ml-auto gap-1.5 rounded-full text-danger hover:bg-danger/10"
            onClick={onClear}
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            Clear filters
          </Button>
        )}
      </div>

      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        {/* search */}
        <div className="sm:col-span-2">
          <label htmlFor="mf-search" className={labelCls}>
            Search
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              id="mf-search"
              type="search"
              value={values.search}
              onChange={(e) => onValuesChange({ search: e.target.value })}
              onKeyDown={onKeyDown}
              placeholder="e.g. bicycle, iPhone, sofa"
              className={`${inputCls} pl-9`}
            />
          </div>
        </div>

        {/* category */}
        <div>
          <label htmlFor="mf-category" className={labelCls}>
            Category
          </label>
          <select
            id="mf-category"
            value={category}
            onChange={(e) => onSelectChange("category", e.target.value)}
            className={inputCls}
          >
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>
          {categoriesStatus === "error" && (
            <button
              type="button"
              onClick={onRetryCategories}
              className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-bold text-danger hover:underline"
            >
              <TriangleAlert className="size-3.5" aria-hidden="true" />
              Categories failed — retry
            </button>
          )}
        </div>

        {/* condition */}
        <div>
          <label htmlFor="mf-condition" className={labelCls}>
            Condition
          </label>
          <select
            id="mf-condition"
            value={condition}
            onChange={(e) => onSelectChange("condition", e.target.value)}
            className={inputCls}
          >
            {CONDITION_OPTIONS.map((o) => (
              <option key={o.value || "any"} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>

        {/* location */}
        <div>
          <label htmlFor="mf-location" className={labelCls}>
            Location
          </label>
          <input
            id="mf-location"
            type="text"
            value={values.location}
            onChange={(e) => onValuesChange({ location: e.target.value })}
            onKeyDown={onKeyDown}
            placeholder="e.g. Dhaka"
            className={inputCls}
          />
        </div>

        {/* price range */}
        <div>
          <label htmlFor="mf-min-price" className={labelCls}>
            Min price ($)
          </label>
          <input
            id="mf-min-price"
            type="text"
            inputMode="decimal"
            value={values.minPrice}
            onChange={(e) => onValuesChange({ minPrice: sanitizePrice(e.target.value) })}
            onKeyDown={onKeyDown}
            placeholder="0"
            className={inputCls}
          />
        </div>
        <div>
          <label htmlFor="mf-max-price" className={labelCls}>
            Max price ($)
          </label>
          <input
            id="mf-max-price"
            type="text"
            inputMode="decimal"
            value={values.maxPrice}
            onChange={(e) => onValuesChange({ maxPrice: sanitizePrice(e.target.value) })}
            onKeyDown={onKeyDown}
            placeholder="500"
            className={inputCls}
          />
        </div>

        {/* sort */}
        <div className="sm:col-span-2">
          <label htmlFor="mf-sort" className={labelCls}>
            Sort by
          </label>
          <select
            id="mf-sort"
            value={sort}
            onChange={(e) => onSelectChange("sort", e.target.value)}
            className={inputCls}
          >
            {SORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
}
