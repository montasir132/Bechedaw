"use client";

/**
 * Listing detail actions: auth-gated wishlist (optimistic toggle + toast) and
 * the Buy Now flow (shipping-address dialog → createCheckout → Stripe hosted
 * page). Guests are sent to sign-in with a `?next=` callback.
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, ShoppingCart, TriangleAlert } from "lucide-react";
import { LiquidHeart, Magnetic } from "@/components/shared/motion-primitives";
import { toast } from "@heroui/react";
import { createCheckout, fetchWishlist, formatPrice, toggleWishlist, type Listing } from "@/lib/marketplace-api";
import { ApiError } from "@/lib/menu-api";
import type { UserRole } from "@/components/shared/navbar/nav-links";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface ListingActionsProps {
  listing: Pick<Listing, "id" | "title" | "price" | "sellerId">;
  viewer: { id: string; role: UserRole | null } | null;
}

type Notice = { kind: "error" | "info"; message: string } | null;

const textareaCls =
  "w-full rounded-xl border border-border bg-card px-3.5 py-3 text-[15px] leading-6 outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/15 aria-[invalid=true]:border-danger aria-[invalid=true]:focus:ring-danger/15";

export default function ListingActions({ listing, viewer }: ListingActionsProps) {
  const router = useRouter();

  /* ------------------------- wishlist ------------------------- */
  const [wished, setWished] = useState(false);
  const [wishPending, setWishPending] = useState(false);

  // Seed the heart from the server wishlist (guests stay unauthenticated).
  // Guests render as un-wished through `wishedActive` — no state reset needed.
  useEffect(() => {
    if (!viewer) return;
    let alive = true;
    fetchWishlist()
      .then((items) => {
        if (alive) setWished(items.some((i) => i.id === listing.id));
      })
      .catch(() => {
        /* leave the default; toggling still works */
      });
    return () => {
      alive = false;
    };
  }, [viewer, listing.id]);

  /** Signed-out viewers never show a filled heart. */
  const wishedActive = viewer ? wished : false;

  async function onWishlist() {
    if (!viewer) {
      router.push(`/sign-in?next=${encodeURIComponent(`/listing/${listing.id}`)}`);
      return;
    }
    const previous = wishedActive;
    setWished(!previous);
    setWishPending(true);
    try {
      const res = await toggleWishlist(listing.id);
      setWished(res.wishlisted);
      toast.success(res.wishlisted ? "Saved to your wishlist" : "Removed from your wishlist", {
        description: res.wishlisted ? "Find it anytime under your wishlist." : undefined,
      });
    } catch (err) {
      setWished(previous);
      toast.danger("Couldn't update your wishlist", {
        description: err instanceof ApiError ? err.message : "Please try again.",
      });
    } finally {
      setWishPending(false);
    }
  }

  /* -------------------------- checkout -------------------------- */
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [address, setAddress] = useState("");
  const [addressError, setAddressError] = useState<string | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  function onBuyNow() {
    if (!viewer) {
      router.push(`/sign-in?next=${encodeURIComponent(`/listing/${listing.id}`)}`);
      return;
    }
    if (viewer.role === "admin") {
      toast.danger("Admin accounts can't purchase listings", {
        description: "Use a buyer account to shop on Bechedaw.",
      });
      return;
    }
    if (listing.sellerId && viewer.id === listing.sellerId) {
      toast.danger("This is your listing", {
        description: "You can't buy your own item — share it with buyers instead.",
      });
      return;
    }
    setNotice(null);
    setCheckoutError(null);
    setAddressError(null);
    setCheckoutOpen(true);
  }

  async function onCheckoutSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (pending) return;

    const shippingAddress = address.trim();
    if (!shippingAddress) {
      setAddressError("A shipping address is required to continue.");
      return;
    }
    setAddressError(null);
    setCheckoutError(null);
    setPending(true);
    try {
      const data = await createCheckout({ listingId: listing.id, shippingAddress });
      // Stripe hosted page — leave the app entirely.
      window.location.href = data.url;
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Couldn't start checkout. Please try again.";
      setPending(false);
      if (err instanceof ApiError && err.status === 409) {
        // An order for this listing is already open — link to the orders page.
        setCheckoutOpen(false);
        setNotice({ kind: "info", message });
        toast.danger("You already have an open order", { description: message });
        return;
      }
      setCheckoutError(message);
      toast.danger("Couldn't start checkout", { description: message });
    }
  }

  /* --------------------------- render --------------------------- */
  return (
    <div className="space-y-3">
      {notice && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-warning/50 bg-warning/10 p-3.5 text-sm"
        >
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
          <div className="min-w-0">
            <p className="font-semibold">{notice.message}</p>
            <Link href="/dashboard/orders" className="mt-1 inline-flex font-bold text-primary hover:underline">
              Go to my orders →
            </Link>
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        <Magnetic className="flex-1 sm:flex-none">
          <Button
            type="button"
            onClick={onBuyNow}
            className="h-12 w-full gap-2 rounded-xl bg-primary px-6 text-[15px] font-bold text-white hover:bg-primary-hover sm:w-auto sm:px-8"
          >
            <ShoppingCart className="size-4" aria-hidden="true" />
            Buy Now - {formatPrice(listing.price)}
          </Button>
        </Magnetic>

        <Button
          type="button"
          variant="outline"
          onClick={() => void onWishlist()}
          disabled={wishPending}
          aria-pressed={wishedActive}
          aria-label={wishedActive ? "Remove from wishlist" : "Add to wishlist"}
          className={`h-12 gap-2 rounded-xl px-6 text-[15px] font-bold ${
            wishedActive
              ? "border-danger/50 bg-danger/10 text-danger hover:bg-danger/15"
              : "border-border text-foreground hover:bg-pink-light hover:text-primary"
          }`}
        >
          <LiquidHeart active={wishedActive} />
          {wishedActive ? "Saved" : "Save"}
        </Button>
      </div>

      <p className="text-xs leading-5 text-muted-foreground">
        Payments are processed securely by Stripe. You&apos;ll review your shipping address before
        paying.
      </p>

      {/* ---------------- checkout dialog ---------------- */}
      <Dialog open={checkoutOpen} onOpenChange={(next) => !pending && setCheckoutOpen(next)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Secure checkout</DialogTitle>
            <DialogDescription>
              {listing.title} — {formatPrice(listing.price)}. You&apos;ll be redirected to Stripe to
              complete your payment.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={onCheckoutSubmit} className="space-y-4">
            <div>
              <label htmlFor="checkout-address" className="mb-1.5 block text-sm font-bold">
                Shipping address <span aria-hidden="true" className="text-danger">*</span>
                <span className="sr-only">(required)</span>
              </label>
              <textarea
                id="checkout-address"
                rows={4}
                value={address}
                onChange={(e) => {
                  setAddress(e.target.value);
                  if (addressError) setAddressError(null);
                }}
                placeholder="House / flat, street, area, city, postal code"
                aria-invalid={addressError ? true : undefined}
                aria-describedby={addressError ? "checkout-address-error" : undefined}
                className={textareaCls}
              />
              {addressError && (
                <p id="checkout-address-error" className="mt-1.5 text-sm font-semibold text-danger">
                  {addressError}
                </p>
              )}
            </div>

            {checkoutError && (
              <p role="alert" className="flex gap-2 rounded-xl border border-danger/40 bg-danger/10 p-3 text-sm text-danger">
                <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                {checkoutError}
              </p>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={pending}
                onClick={() => setCheckoutOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={pending} className="gap-2 font-bold">
                {pending ? (
                  <>
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                    Redirecting…
                  </>
                ) : (
                  "Continue to payment"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
