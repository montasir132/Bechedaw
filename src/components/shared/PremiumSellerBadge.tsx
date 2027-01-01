import { Crown } from "lucide-react";
import { cn } from "cn";

/**
 * "Premium Seller" badge. Rendered ONLY when the backend says the seller
 * has an active, approved Premium subscription (`isPremium` /
 * `sellerPremium` computed server-side from subscriptionPlan +
 * subscriptionStatus + expiry). Pending, rejected, past-due or expired
 * subscriptions never reach this component with a truthy flag.
 */
export default function PremiumSellerBadge({
  className,
  size = "sm",
}: {
  className?: string;
  size?: "sm" | "md";
}) {
  return (
    <span
      title="Active Premium subscription, verified by Bechedaw"
      aria-label="Premium Seller — active Premium subscription"
      className={cn(
        "inline-flex items-center gap-1 rounded-full border border-secondary/50 bg-secondary/15 font-extrabold whitespace-nowrap text-amber-700 dark:text-secondary",
        size === "sm" ? "h-6 px-2 text-[11px]" : "h-7 px-2.5 text-xs",
        className
      )}
    >
      <Crown className={size === "sm" ? "size-3.5" : "size-4"} aria-hidden="true" />
      Premium Seller
    </span>
  );
}
