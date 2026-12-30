"use client";

/**
 * Shared listing form used by /dashboard/listings/new and
 * /dashboard/listings/[id]. Client validation mirrors the API exactly
 * (title 3-120, description 10-2000, price > 0, category required, condition
 * enum, location 2-120, 1-6 http(s) image URLs); server messages arrive via
 * `serverError` and are shown as a banner + toast by the calling page.
 */

import { useEffect, useState } from "react";
import { ImagePlus, Loader2, RefreshCw, Trash2 } from "lucide-react";
import { ApiError } from "@/lib/menu-api";
import { fetchCategories, type Category, type Condition, type ListingInput } from "@/lib/marketplace-api";

const inputClass =
  "w-full rounded-xl border border-border bg-card px-3.5 text-[15px] text-foreground outline-none transition placeholder:text-muted-foreground focus:border-primary focus:ring-4 focus:ring-primary/15 disabled:cursor-not-allowed disabled:bg-muted/60 disabled:text-muted-foreground";

const errorClass = "text-xs font-semibold text-danger";

const CONDITIONS: { value: Condition; label: string }[] = [
  { value: "new", label: "New" },
  { value: "like-new", label: "Like new" },
  { value: "used", label: "Used" },
  { value: "refurbished", label: "Refurbished" },
];

const MAX_IMAGES = 6;

function isHttpUrl(value: string): boolean {
  try {
    const u = new URL(value);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

interface ListingFormProps {
  /** Pre-filled values (edit page) — the form starts empty otherwise. */
  initial?: Partial<ListingInput>;
  submitLabel?: string;
  submitting?: boolean;
  /** Server-side validation error (human-readable, already from the API). */
  serverError?: string | null;
  onSubmit: (input: ListingInput) => void;
}

export default function ListingForm({
  initial,
  submitLabel = "Submit for review",
  submitting = false,
  serverError,
  onSubmit,
}: ListingFormProps) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [price, setPrice] = useState(initial?.price ? String(initial.price) : "");
  const [categoryId, setCategoryId] = useState(initial?.categoryId ?? "");
  const [condition, setCondition] = useState<Condition>(initial?.condition ?? "used");
  const [location, setLocation] = useState(initial?.location ?? "");
  const [images, setImages] = useState<string[]>(initial?.images?.length ? initial.images : [""]);
  const [errors, setErrors] = useState<Record<string, string>>({});

  /* ------------------------------ categories ----------------------------- */

  const [categories, setCategories] = useState<Category[] | null>(null);
  const [categoriesError, setCategoriesError] = useState("");
  const [categoriesRetry, setCategoriesRetry] = useState(0);

  useEffect(() => {
    const ac = new AbortController();
    fetchCategories(ac.signal)
      .then((list) => {
        if (ac.signal.aborted) return;
        setCategories(list);
        setCategoriesError("");
      })
      .catch((e: unknown) => {
        if (ac.signal.aborted || (e as Error).name === "AbortError") return;
        setCategoriesError(e instanceof ApiError ? e.message : "Couldn't load categories.");
      });
    return () => ac.abort();
  }, [categoriesRetry]);

  /* -------------------------------- images ------------------------------ */

  function setImageAt(index: number, value: string) {
    setImages((prev) => prev.map((img, i) => (i === index ? value : img)));
  }

  function removeImageAt(index: number) {
    setImages((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== index) : prev));
  }

  function addImage() {
    setImages((prev) => (prev.length < MAX_IMAGES ? [...prev, ""] : prev));
  }

  /* ------------------------------ validation ---------------------------- */

  function validate(): Record<string, string> {
    const errs: Record<string, string> = {};
    if (title.trim().length < 3 || title.trim().length > 120) {
      errs.title = "Title must be 3-120 characters.";
    }
    if (description.trim().length < 10 || description.trim().length > 2000) {
      errs.description = "Description must be 10-2000 characters.";
    }
    const numericPrice = Number(price);
    if (!price.trim() || !Number.isFinite(numericPrice) || numericPrice <= 0 || numericPrice > 10_000_000) {
      errs.price = "Enter a price greater than 0 (up to 10,000,000).";
    }
    if (!categoryId) errs.categoryId = "Pick a category.";
    if (!CONDITIONS.some((c) => c.value === condition)) errs.condition = "Pick a condition.";
    if (location.trim().length < 2 || location.trim().length > 120) {
      errs.location = "Location must be 2-120 characters.";
    }
    const urls = images.map((i) => i.trim()).filter(Boolean);
    if (urls.length < 1 || urls.length > MAX_IMAGES) {
      errs.images = `Add between 1 and ${MAX_IMAGES} image URLs.`;
    } else if (!urls.every(isHttpUrl)) {
      errs.images = "Every image must be a valid http(s) URL.";
    }
    return errs;
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    const errs = validate();
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;
    onSubmit({
      title: title.trim(),
      description: description.trim(),
      price: Number(price),
      categoryId,
      condition,
      location: location.trim(),
      images: images.map((i) => i.trim()).filter(Boolean),
    });
  }

  /* -------------------------------- render ------------------------------ */

  return (
    <form onSubmit={submit} noValidate className="max-w-3xl space-y-6">
      {serverError ? (
        <p
          role="alert"
          className="rounded-xl border border-danger/40 bg-danger/5 px-4 py-3 text-sm font-semibold text-danger"
        >
          {serverError}
        </p>
      ) : null}

      <section className="rounded-2xl border border-border bg-card p-6">
        <h2 className="text-base font-extrabold text-foreground">Listing details</h2>

        <div className="mt-5 space-y-4">
          <label className="block space-y-1.5">
            <span className="text-sm font-bold">
              Title <span className="font-normal text-muted-foreground">(3-120 characters)</span>
            </span>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={120}
              placeholder="e.g. iPhone 13 Pro — 128GB, great condition"
              aria-invalid={errors.title ? true : undefined}
              className={`${inputClass} h-11`}
            />
            {errors.title ? <span className={errorClass}>{errors.title}</span> : null}
          </label>

          <label className="block space-y-1.5">
            <span className="text-sm font-bold">
              Description <span className="font-normal text-muted-foreground">(10-2000 characters)</span>
            </span>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={6}
              maxLength={2000}
              placeholder="Describe the item, its condition, what's included and why you're selling it."
              aria-invalid={errors.description ? true : undefined}
              className={`${inputClass} resize-y py-2.5`}
            />
            <span className="block text-right text-xs text-muted-foreground">
              {description.trim().length}/2000
            </span>
            {errors.description ? <span className={errorClass}>{errors.description}</span> : null}
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="text-sm font-bold">Price (USD)</span>
              <input
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                type="number"
                min={0.01}
                max={10_000_000}
                step="0.01"
                inputMode="decimal"
                placeholder="0.00"
                aria-invalid={errors.price ? true : undefined}
                className={`${inputClass} h-11`}
              />
              {errors.price ? <span className={errorClass}>{errors.price}</span> : null}
            </label>

            <label className="block space-y-1.5">
              <span className="text-sm font-bold">Condition</span>
              <select
                value={condition}
                onChange={(e) => setCondition(e.target.value as Condition)}
                aria-invalid={errors.condition ? true : undefined}
                className={`${inputClass} h-11`}
              >
                {CONDITIONS.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
              {errors.condition ? <span className={errorClass}>{errors.condition}</span> : null}
            </label>

            <label className="block space-y-1.5">
              <span className="text-sm font-bold">Category</span>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                disabled={!categories && !categoriesError}
                aria-invalid={errors.categoryId ? true : undefined}
                className={`${inputClass} h-11`}
              >
                <option value="">
                  {categoriesError ? "Categories unavailable" : categories ? "Pick a category…" : "Loading categories…"}
                </option>
                {(categories ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              {categoriesError ? (
                <span className="flex items-center gap-2">
                  <span className={errorClass}>{categoriesError}</span>
                  <button
                    type="button"
                    onClick={() => setCategoriesRetry((n) => n + 1)}
                    className="inline-flex items-center gap-1 text-xs font-bold text-primary underline-offset-2 hover:underline"
                  >
                    <RefreshCw className="size-3" aria-hidden="true" /> Retry
                  </button>
                </span>
              ) : null}
              {errors.categoryId ? <span className={errorClass}>{errors.categoryId}</span> : null}
            </label>

            <label className="block space-y-1.5">
              <span className="text-sm font-bold">Location</span>
              <input
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                maxLength={120}
                placeholder="e.g. Dhanmondi, Dhaka"
                aria-invalid={errors.location ? true : undefined}
                className={`${inputClass} h-11`}
              />
              {errors.location ? <span className={errorClass}>{errors.location}</span> : null}
            </label>
          </div>
        </div>
      </section>

      {/* ------------------------------ images ------------------------------ */}
      <section className="rounded-2xl border border-border bg-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-foreground">Photos</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              1-{MAX_IMAGES} image URLs (http or https). The first one is the cover photo.
            </p>
          </div>
          <span className="text-xs font-bold text-muted-foreground" aria-live="polite">
            {images.filter((i) => i.trim()).length}/{MAX_IMAGES}
          </span>
        </div>

        <div className="mt-4 space-y-3">
          {images.map((value, index) => {
            const valid = value.trim() && isHttpUrl(value.trim());
            return (
              <div key={index} className="flex items-start gap-3 rounded-xl border border-border bg-muted/30 p-3">
                {valid ? (
                  // Plain <img>: arbitrary seller URLs are not on the next/image allowlist.
                  <img
                    src={value.trim()}
                    alt={`Preview of image ${index + 1}`}
                    loading="lazy"
                    className="size-16 shrink-0 rounded-lg border border-border object-cover"
                  />
                ) : (
                  <span className="grid size-16 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
                    <ImagePlus className="size-6" aria-hidden="true" />
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-bold text-muted-foreground">
                      Image {index + 1} URL {index === 0 ? "(cover)" : ""}
                    </span>
                    <input
                      value={value}
                      onChange={(e) => setImageAt(index, e.target.value)}
                      type="url"
                      inputMode="url"
                      placeholder="https://example.com/photo.jpg"
                      className={`${inputClass} h-10`}
                    />
                  </label>
                </div>
                <button
                  type="button"
                  onClick={() => removeImageAt(index)}
                  disabled={images.length === 1}
                  aria-label={`Remove image ${index + 1}`}
                  className="mt-6 inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground transition-colors hover:border-danger/40 hover:bg-danger/5 hover:text-danger focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>

        {errors.images ? (
          <p role="alert" className={`mt-2 ${errorClass}`}>
            {errors.images}
          </p>
        ) : null}

        <button
          type="button"
          onClick={addImage}
          disabled={images.length >= MAX_IMAGES}
          className="mt-3 inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-bold text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ImagePlus className="size-4 text-primary" aria-hidden="true" /> Add another image
        </button>
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={submitting}
          aria-busy={submitting || undefined}
          className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-white transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-70"
        >
          {submitting ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Saving…
            </>
          ) : (
            submitLabel
          )}
        </button>
      </div>
    </form>
  );
}
