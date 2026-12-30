import AboutSection from "@/components/home/AboutSection";
import CategoriesStrip from "@/components/home/CategoriesStrip";
import FeaturedListings from "@/components/home/FeaturedListings";
import HeroSection from "@/components/home/HeroSection";
import HomeMotion from "@/components/home/HomeMotion";
import HowItWorks from "@/components/home/HowItWorks";

export default function Home() {
  return (
    <HomeMotion>
      <main className="flex-1">
        <HeroSection />
        <CategoriesStrip />
        <FeaturedListings />
        <HowItWorks />
        <AboutSection />
      </main>
    </HomeMotion>
  );
}
