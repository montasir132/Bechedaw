import type { LucideIcon } from "lucide-react";
import { BadgeCheck, ShieldCheck, Star, Wallet } from "lucide-react";

export type AccentTone = "primary" | "secondary" | "success";

export interface TrustIndicator {
  icon: LucideIcon;
  label: string;
  tone: AccentTone;
}

export interface Feature {
  icon: LucideIcon;
  title: string;
  description: string;
  tone: AccentTone;
}

export const toneClasses: Record<AccentTone, string> = {
  primary: "bg-pink-light text-primary",
  secondary: "bg-secondary/10 text-secondary",
  success: "bg-success/10 text-success",
};

/* Decorative brand imagery — next/image is only allowed for images.unsplash.com. */
export const heroImage = {
  src: "https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=1400&q=80",
  alt: "Racks of pre-owned clothing in a community second-hand shop",
} as const;

export const aboutImage = {
  src: "https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=1400&q=80",
  alt: "A neighbourhood store shelves lined with goods ready for a second life",
} as const;

export const trustIndicators: readonly TrustIndicator[] = [
  { icon: ShieldCheck, label: "Verified sellers", tone: "success" },
  { icon: BadgeCheck, label: "Moderated listings", tone: "secondary" },
  { icon: Wallet, label: "Secure checkout", tone: "primary" },
];

export const features: readonly Feature[] = [
  {
    icon: ShieldCheck,
    title: "Verified Sellers",
    description: "Every seller applies with business details and an ID document, reviewed by our admins.",
    tone: "success",
  },
  {
    icon: BadgeCheck,
    title: "Moderated Listings",
    description: "Each listing is checked by a moderator before it goes live, so what you see is what you get.",
    tone: "primary",
  },
  {
    icon: Wallet,
    title: "Secure Checkout",
    description: "Payments run through Stripe's hosted checkout — your card details never touch Bechedaw.",
    tone: "secondary",
  },
  {
    icon: Star,
    title: "Honest Reviews",
    description: "Reviews are tied to real orders, so ratings come from buyers who actually purchased.",
    tone: "primary",
  },
];
