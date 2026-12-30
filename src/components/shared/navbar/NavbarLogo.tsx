import Link from "next/link";
import { cn } from "cn";

interface NavbarLogoProps {
  className?: string;
  iconClassName?: string;
}

/**
 * Bechedaw wordmark: a price-tag mark (second-hand goods) in the brand's
 * forest green with an amber accent dot, next to the two-tone wordmark.
 */
export default function NavbarLogo({ className, iconClassName }: NavbarLogoProps) {
  return (
    <Link
      href="/"
      aria-label="Bechedaw.com home"
      className={cn(
        "flex shrink-0 items-center gap-2 rounded-lg outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
        className
      )}
    >
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className={cn("size-8 shrink-0", iconClassName)}
      >
        {/* Price tag (forest green) — pre-owned goods */}
        <path
          d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.83z"
          fill="#166534"
        />
        {/* Tag hole */}
        <circle cx="7" cy="7" r="1.6" fill="#FAF9F6" />
        {/* Amber accent dot */}
        <circle cx="19.8" cy="19.8" r="2.4" fill="#F59E0B" />
      </svg>
      <span className="text-lg font-extrabold tracking-tight sm:text-xl">
        <span className="text-foreground">Bech</span>
        <span className="text-primary">edaw</span>
        <span className="text-secondary">.com</span>
      </span>
    </Link>
  );
}
