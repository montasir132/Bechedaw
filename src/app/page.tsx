import AboutSection from "@/components/home/AboutSection";
import CategoriesStrip from "@/components/home/CategoriesStrip";
import FeaturedListings from "@/components/home/FeaturedListings";
import HeroSection from "@/components/home/HeroSection";
import HomeMotion from "@/components/home/HomeMotion";
import HowItWorks from "@/components/home/HowItWorks";
import { getSessionRole } from "@/lib/session-role";
import { shouldShowSellerCta } from "@/components/shared/navbar/nav-links";

export default async function Home() {
  // Sellers/admins don't see the "Become a Seller" marketing CTA (guests
  // and buyers do). Read-time visibility only — not authorization.
  const role = await getSessionRole();

  return (
    <HomeMotion>
      <main className="flex-1">
        <HeroSection showSellerCta={shouldShowSellerCta(role)} />
        <CategoriesStrip />
        <FeaturedListings />
        <HowItWorks />
        <AboutSection />
      </main>
    </HomeMotion>
  );
}
