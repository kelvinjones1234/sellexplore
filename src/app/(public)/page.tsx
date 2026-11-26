import React from "react";
import HeroSection from "./components/HeroSection";
import Pricing from "./components/Pricing";
import FaqSection from "./components/FaqSection";
import OrangePattern from "./components/OrangePattern";
import FeatureSlider from "./components/FeatureSlider";
import SellerPainPoint from "./components/SellerPainPoint";
import HowItWorks from "./components/HowItWorks";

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
