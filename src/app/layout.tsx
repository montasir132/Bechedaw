import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Toast } from "@heroui/react";
import Navbar from "@/components/shared/navbar/Navbar";
import PublicChrome from "@/components/shared/PublicChrome";
import ChatbotWidget from "@/components/chatbot/ChatbotWidget";
import PageViewTracker from "@/components/analytics/PageViewTracker";
import { getSessionRole } from "@/lib/session-role";
import { shouldShowSellerCta } from "@/components/shared/navbar/nav-links";
import "./globals.css";
import Footer from "@/components/shared/footer/Footer";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Bechedaw.com — Community Buy & Sell Marketplace for Pre-Owned Goods",
  description:
    "Bechedaw is a community marketplace for pre-owned goods. Browse verified listings, buy safely with secure checkout, and sell what you no longer need.",
  // Bechedaw tag mark: src/app/icon.svg (served at /icon.svg), ICO fallback
  // at /favicon.ico, 180px raster apple-touch-icon in public/.
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
    shortcut: "/favicon.ico",
    apple: "/apple-touch-icon.png",
  },
};
export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Sellers/admins don't see the footer's "Become a Seller" quick link;
  // guests and buyers keep it (visibility only, not authorization).
  const showSellerCta = shouldShowSellerCta(await getSessionRole());

  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {/* Theme init BEFORE first paint: saved preference (localStorage
            "bechedaw-theme") wins, else the system prefers-color-scheme.
            Runs synchronously at the top of <body> so there is no theme
            flash and no hydration mismatch; ThemeToggle syncs from here. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=window.localStorage.getItem('bechedaw-theme');var d=t?t==='dark':window.matchMedia('(prefers-color-scheme: dark)').matches;document.documentElement.classList.toggle('dark',d);document.documentElement.style.colorScheme=d?'dark':'light';}catch(e){}})();`,
          }}
        />
        {/* Public chrome hides itself on /dashboard (which has its own sidebar + navbar). */}
        <PublicChrome>
          <Navbar />
        </PublicChrome>
        {children}
        <PublicChrome>
          <Footer showSellerCta={showSellerCta} />
        </PublicChrome>
        {/* Single global HeroUI toast region: `toast.*` pushes to one shared
            queue, so exactly one provider may be mounted anywhere in the app. */}
        <Toast.Provider />
        {/* Bechedaw Assistant: floating chat widget, mounted once app-wide.
            It reads GET /assistantStatus (never key material) and POSTs to
            /chat, which falls back to the local engine when Gemini isn't set. */}
        <ChatbotWidget />
        {/* Anonymous page-view counter for admin analytics (public pages only). */}
        <PageViewTracker />
      </body>
    </html>
  );
}
