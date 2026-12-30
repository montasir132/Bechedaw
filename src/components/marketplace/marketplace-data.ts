import type { Condition } from "@/lib/marketplace-api";

/** Options for the marketplace condition filter (`""` = any). */
export const CONDITION_OPTIONS: readonly { value: Condition | ""; label: string }[] = [
  { value: "", label: "Any condition" },
  { value: "new", label: "New" },
  { value: "like-new", label: "Like new" },
  { value: "used", label: "Used" },
  { value: "refurbished", label: "Refurbished" },
];

export const CONDITION_LABELS: Record<Condition, string> = {
  new: "New",
  "like-new": "Like new",
  used: "Used",
  refurbished: "Refurbished",
};

/** Badge tones per condition — kept in sync with the brand palette in globals.css. */
export const CONDITION_TONES: Record<Condition, string> = {
  new: "bg-success/10 text-success",
  "like-new": "bg-teal/10 text-teal",
  used: "bg-muted text-muted-foreground",
  refurbished: "bg-warning/10 text-warning",
};

export const SORT_OPTIONS: readonly { value: string; label: string }[] = [
  { value: "newest", label: "Newest first" },
  { value: "price_asc", label: "Price: low to high" },
  { value: "price_desc", label: "Price: high to low" },
  { value: "popular", label: "Most popular" },
];

/** Values accepted by the API's `sort` parameter. */
export const SORT_VALUES = ["newest", "price_asc", "price_desc", "popular"] as const;

export const PAGE_SIZE = 12;

/** Link used by category chips on the homepage and in the filter bar. */
export const categoryHref = (name: string) =>
  `/marketplace?category=${encodeURIComponent(name)}`;
