"use client";

/** Image gallery: large main image + clickable thumbnails (client-owned state). */

import { useState } from "react";
import { Package } from "lucide-react";

interface ListingGalleryProps {
  images: string[];
  title: string;
}

export default function ListingGallery({ images, title }: ListingGalleryProps) {
  const [active, setActive] = useState(0);
  const safeIndex = images.length > 0 ? Math.min(active, images.length - 1) : 0;
  const current = images[safeIndex];

  if (images.length === 0) {
    return (
      <div
        className="flex aspect-[4/3] w-full items-center justify-center rounded-2xl border border-border bg-muted"
        role="img"
        aria-label={`${title} (no photo)`}
      >
        <div className="flex flex-col items-center gap-2 text-muted-foreground">
          <Package className="size-10" aria-hidden="true" />
          <span className="text-sm font-semibold">No photos yet</span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-border bg-muted shadow-[var(--shadow)]">
        <img
          key={current}
          src={current}
          alt={`${title} — photo ${safeIndex + 1} of ${images.length}`}
          className="h-full w-full object-cover"
        />
        {images.length > 1 && (
          <span className="absolute right-3 bottom-3 rounded-full bg-black/60 px-2.5 py-1 text-xs font-bold text-white">
            {safeIndex + 1} / {images.length}
          </span>
        )}
      </div>

      {images.length > 1 && (
        <ul className="flex flex-wrap gap-2.5" aria-label="Listing photos">
          {images.map((src, i) => (
            <li key={`${src}-${i}`}>
              <button
                type="button"
                onClick={() => setActive(i)}
                aria-label={`Show photo ${i + 1}`}
                aria-current={i === safeIndex}
                className={`size-16 overflow-hidden rounded-xl border-2 transition-all sm:size-20 ${
                  i === safeIndex
                    ? "border-primary shadow-[0_4px_12px_rgba(22,101,52,0.2)]"
                    : "border-border opacity-75 hover:opacity-100"
                }`}
              >
                <img src={src} alt="" loading="lazy" className="h-full w-full object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
