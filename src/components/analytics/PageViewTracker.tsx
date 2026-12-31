"use client";

/**
 * Anonymous page-view tracking for the admin analytics dashboard
 * (POST /trackPageView). Mounted once in the root layout. Public pages only
 * (dashboard routes are never tracked), with a stable random visitorId in
 * localStorage and a 30-minute de-dupe per path stored in sessionStorage so
 * back/forward navigation and re-renders don't inflate counts. Listing
 * detail pages (/listing/<id>) are recorded as kind "listing" with listingId.
 */

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { trackPageView } from "@/lib/marketplace-api";

const VISITOR_KEY = "bechedaw-visitor-id";
const SEEN_KEY = "bechedaw-pageviews";
const DEDUPE_WINDOW_MS = 30 * 60 * 1000;

function getVisitorId(): string {
  try {
    const existing = window.localStorage.getItem(VISITOR_KEY);
    if (existing && existing.length <= 100) return existing;
    const id =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `v-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
    window.localStorage.setItem(VISITOR_KEY, id);
    return id;
  } catch {
    return `v-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  }
}

function sawRecently(path: string): boolean {
  try {
    const raw = window.sessionStorage.getItem(SEEN_KEY);
    const map: Record<string, number> = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    const now = Date.now();
    const last = map[path];
    // Prune stale entries while we're here.
    for (const k of Object.keys(map)) if (now - map[k] > DEDUPE_WINDOW_MS) delete map[k];
    if (last && now - last < DEDUPE_WINDOW_MS) {
      window.sessionStorage.setItem(SEEN_KEY, JSON.stringify(map));
      return true;
    }
    map[path] = now;
    window.sessionStorage.setItem(SEEN_KEY, JSON.stringify(map));
    return false;
  } catch {
    return false;
  }
}

export default function PageViewTracker() {
  const pathname = usePathname();

  useEffect(() => {
    if (!pathname) return;
    // Never count dashboard/admin screens.
    if (pathname === "/dashboard" || pathname.startsWith("/dashboard/")) return;
    // Skip prefetch-only / static asset paths if they ever surface.
    if (/\.[a-z0-9]+$/i.test(pathname)) return;
    if (sawRecently(pathname)) return;

    const listingMatch = /^\/listing\/([a-f\d]{24})$/i.exec(pathname);
    const listingId = listingMatch ? listingMatch[1] : undefined;

    // Fire-and-forget; failures must never affect the page.
    void trackPageView({ path: pathname, visitorId: getVisitorId(), listingId }).catch(() => {});
  }, [pathname]);

  return null;
}
