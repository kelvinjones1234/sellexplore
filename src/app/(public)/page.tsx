import HeroSection from "./components/hero-section";
import Pricing from "./components/pricing";
import FaqSection from "./components/faq-section";
import OrangePattern from "./components/orange-pattern";
import FeatureSlider from "./components/feature-slider";
import SellerPainPoint from "./components/seller-pain-point";
import HowItWorks from "./components/how-it-works";
import WalkthroughSection from "@/src/components/landing/WalkthroughSection";
import WholesaleSyncSection from "@/src/components/landing/WholesaleSyncSection";

const HomePage = () => {
  return (
    <div>
      <div className="landing-hero-band bg-[var(--color-hero-dark-orange)] text-white lg:-ml-24 lg:pl-24 pb-6 sm:pb-10">
        <section className="hero-section section">
          <HeroSection />
        </section>
        <section className="mt-6 sm:mt-10">
          <FeatureSlider />
        </section>
      </div>
      <WalkthroughSection />
      <SellerPainPoint />
      <HowItWorks />
      <WholesaleSyncSection />
      <Pricing />
      <FaqSection />
      <OrangePattern />
    </div>
  );
};

export default HomePage;
