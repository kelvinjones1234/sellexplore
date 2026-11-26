import HeroSection from "./components/hero-section";
import Pricing from "./components/pricing";
import FaqSection from "./components/faq-section";
import OrangePattern from "./components/orange-pattern";
import FeatureSlider from "./components/feature-slider";
import SellerPainPoint from "./components/seller-pain-point";
import HowItWorks from "./components/how-it-works";

const HomePage = () => {
  return (
    <div className="space-y-12 sm:space-y-24 lg:space-y-32 pb-12 sm:pb-24 lg:pb-32">
      <section className="hero-section section">
        <HeroSection />
      </section>
      <section>
        <FeatureSlider />
      </section>
      <section className="seller-pain-point">
        <SellerPainPoint />
      </section>
      <section>
        <HowItWorks />
      </section>
      <section id="pricing" className="scroll-mt-8">
        <Pricing />
      </section>
      <section id="faq" className="scroll-mt-8">
        <FaqSection />
      </section>
      <section>
        <OrangePattern />
      </section>
    </div>
  );
};

export default HomePage;
