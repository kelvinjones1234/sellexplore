// ./templates/registry.tsx

import BuilderLayout from "./default-template/BuilderLayout";
import AboutPageCanvas from "./default-template/private/aboutPage/AboutPageCanvas";
import DetailPageCanvas from "./default-template/private/detailPage/DetailPageCanvas";
import LandingPageCanvas from "./default-template/private/landingPage/LandingPageCanvas";

import StorefrontLayout from "./default-template/StorefrontLayout";
import LandingPageUI from "./default-template/public/LandingPageUI";
import ProductDetailUI from "./default-template/public/ProductDetailUI";
import AboutUI from "./default-template/public/AboutUI";

export const BuilderRegistry = {
  "default-template": {
    BuilderLayout: BuilderLayout,
    pages: {
      home: LandingPageCanvas,
      "product-detail": DetailPageCanvas,
      about: AboutPageCanvas,
    },
  },
};

export const PublicRegistry = {
  "default-template": {
    StorefrontLayout: StorefrontLayout,
    pages: {
      home: LandingPageUI,
      "product-detail": ProductDetailUI,
      about: AboutUI,
    },
  },
};