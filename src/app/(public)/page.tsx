import React from "react";
import HeroSection from "./components/HeroSection";
import Pricing from "./components/Pricing";
import OrangePattern from "./components/OrangePattern";
import GeneralFooter from "./components/GeneralFooter";
import FeatureSlider from "./components/FeatureSlider";
import SellerPainPoint from "./components/SellerPainPoint";
import HowItWorks from "./components/HowItWorks";


const HomePage = () => {
  return (
    <div>
      <section className="hero-section section z-[-20]">
        <HeroSection />
      </section>
      <section className="mt-[12rem">
        <FeatureSlider />
      </section>
      <section className="seller-pain-point">
        <SellerPainPoint />
      </section>
      <section>
        <HowItWorks />
      </section>
      <section id="pricing">
        <Pricing />
      </section>
      <section>
        <OrangePattern />
      </section>
      <GeneralFooter />
    </div>
  );
};

export default HomePage;
