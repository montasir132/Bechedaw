"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, MapPin, Package, Star } from "lucide-react";
import { toast } from "@heroui/react";
import { ApiError } from "@/lib/menu-api";
import { authClient } from "@/lib/auth-client";
import { fetchWishlist, formatPrice, toggleWishlist, type Listing } from "@/lib/marketplace-api";
import { CONDITION_LABELS, CONDITION_TONES } from "./marketplace-data";
import { LiquidHeart, VelocityTilt } from "@/components/shared/motion-primitives";
import PremiumSellerBadge from "@/components/shared/PremiumSellerBadge";

interface ListingCardProps {
  listing: Listing;
  /** Passed to next/link — lets a grid opt out of motion/hover effects later. */
  className?: string;
}

/* Shared wishlist-id cache: every card previously fetched the whole
 * wishlist itself (12 cards = 12 requests). One in-flight request is shared
 * across cards and reused for 30s; toggles update the cached set in place
 * so sibling cards stay in sync without a refetch. */
let idsCache: { at: number; ids: Set<string> } | null = null;
let idsInflight: Promise<Set<string>> | null = null;

function loadWishlistIds(): Promise<Set<string>> {
  const now = Date.now();
  if (idsCache && now - idsCache.at < 30_000) return Promise.resolve(idsCache.ids);
  if (!idsInflight) {
    idsInflight = fetchWishlist()
      .then((items) => {
        const ids = new Set(items.map((i) => i.id));
        idsCache = { at: Date.now(), ids };
        return ids;
      })
      .catch(() => new Set<string>())
      .finally(() => {
        idsInflight = null;
      });
  }
  return idsInflight;
}

function applyWishlistCache(listingId: string, wished: boolean) {
  if (!idsCache) return;
  if (wished) idsCache.ids.add(listingId);
  else idsCache.ids.delete(listingId);
  idsCache.at = Date.now();
}

/**
 * Shared listing card used by the homepage "Featured listings" grid and the
 * marketplace browse grid. Images are arbitrary seller URLs, so a plain <img>
 * is used (next/image only allows images.unsplash.com).
 *
 * Wishlist: the heart button sits OUTSIDE the card <Link> (valid nesting,
 * no accidental navigation). Signed-in users get an optimistic toggle
 * seeded from the shared wishlist cache; guests are sent to sign-in.
 * The Premium Seller pill only renders when the backend flags the seller
 * as actively premium (`sellerPremium`).
 */
export default function ListingCard({ listing, className }: ListingCardProps) {
  const router = useRouter();
  const { data: session } = authClient.useSession();
  const signedIn = Boolean(session?.user);
  const [wished, setWished] = useState(false);
  const [wishPending, setWishPending] = useState(false);

  useEffect(() => {
    if (!signedIn) return;
    let alive = true;
    loadWishlistIds().then((ids) => {
      if (alive) setWished(ids.has(listing.id));
    });
    return () => {
      alive = false;
    };
  }, [signedIn, listing.id]);

  async function onToggleWishlist(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (wishPending) return;
    if (!signedIn) {
      router.push(`/sign-in?next=${encodeURIComponent(`/listing/${listing.id}`)}`);
      return;
    }
    const previous = wished;
    setWished(!previous);
    setWishPending(true);
    try {
      const res = await toggleWishlist(listing.id);
      setWished(res.wishlisted);
      applyWishlistCache(listing.id, res.wishlisted);
      toast.success(res.wishlisted ? "Saved to your wishlist" : "Removed from your wishlist");
    } catch (err) {
      setWished(previous);
      if (err instanceof ApiError && err.status === 401) {
        router.push(`/sign-in?next=${encodeURIComponent(`/listing/${listing.id}`)}`);
        return;
      }
      toast.danger("Couldn't update your wishlist", {
        description: err instanceof ApiError ? err.message : "Please try again.",
      });
    } finally {
      setWishPending(false);
    }
  }

  const rated = listing.rating.count > 0;

  return (
    <VelocityTilt className="h-full">
    <div className="relative h-full">
    <Link
      href={`/listing/${listing.id}`}
      className={`group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-[var(--shadow)] transition-all duration-200 hover:-translate-y-1 hover:border-primary/40 hover:shadow-[0_12px_28px_rgba(22,101,52,0.14)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${className ?? ""}`}
    >
      {/* ---------- image ---------- */}
      <div className="relative aspect-[4/3] overflow-hidden bg-muted">
        {listing.image ? (
          <img
            src={listing.image}
            alt={listing.title}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center" role="img" aria-label={`${listing.title} (no photo)`}>
            <Package className="size-9 text-muted-foreground" aria-hidden="true" />
          </div>
        )}

        <span
          className={`absolute top-3 left-3 rounded-full px-2.5 py-1 text-xs font-bold shadow-sm ${CONDITION_TONES[listing.condition]}`}
        >
          {CONDITION_LABELS[listing.condition]}
        </span>
      </div>

      {/* ---------- body ---------- */}
      <div className="flex flex-1 flex-col gap-2 p-4">
        {listing.categoryName && (
          <span className="text-xs font-bold tracking-wide text-primary uppercase">
            {listing.categoryName}
          </span>
        )}

        <h3 className="line-clamp-2 text-[15px] leading-snug font-bold text-foreground transition-colors group-hover:text-primary">
          {listing.title}
        </h3>

        <div className="flex flex-wrap items-center gap-2">
          <p className="text-xl font-extrabold text-primary">{formatPrice(listing.price)}</p>
          {listing.sellerPremium ? <PremiumSellerBadge /> : null}
        </div>

        <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-xs text-muted-foreground">
          {listing.location && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-3.5" aria-hidden="true" />
              {listing.location}
            </span>
          )}

          <span
            className="inline-flex items-center gap-1"
            aria-label={rated ? `Rated ${listing.rating.average} out of 5 from ${listing.rating.count} reviews` : "No reviews yet"}
          >
            <Star
              className={`size-3.5 ${rated ? "fill-secondary text-secondary" : "text-muted-foreground"}`}
              aria-hidden="true"
            />
            {rated ? `${listing.rating.average.toFixed(1)} (${listing.rating.count})` : "No reviews"}
          </span>

          <span className="inline-flex items-center gap-1">
            <Eye className="size-3.5" aria-hidden="true" />
            {listing.views}
          </span>
        </div>
      </div>
    </Link>

    {/* ---------- wishlist heart + featured (siblings of the Link) ---------- */}
    <div className="absolute top-3 right-3 z-10 flex flex-col items-end gap-2">
      <button
        type="button"
        onClick={(e) => void onToggleWishlist(e)}
        disabled={wishPending}
        aria-pressed={signedIn ? wished : false}
        aria-label={wished ? `Remove ${listing.title} from wishlist` : `Save ${listing.title} to wishlist`}
        title={wished ? "Remove from wishlist" : "Save to wishlist"}
        className={`inline-flex size-9 items-center justify-center rounded-full shadow-sm backdrop-blur transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60 ${
          wished
            ? "bg-danger/90 text-white"
            : "bg-card/90 text-foreground hover:bg-pink-light hover:text-danger"
        }`}
      >
        <LiquidHeart active={signedIn && wished} />
      </button>
      {listing.isFeatured && (
        <span className="pointer-events-none rounded-full bg-secondary px-2.5 py-1 text-xs font-bold text-secondary-foreground shadow-sm">
          Featured
        </span>
      )}
    </div>
    </div>
    </VelocityTilt>
  );
}
