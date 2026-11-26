"use client";

import React from "react";
import CategoriesCanvas from "../sections/categories-canvas";
import FeaturedCanvas from "../sections/featured-canvas";
import ItemsGroupCanvas from "../sections/items-group-canvas";
import HeroCanvas from "../sections/hero-canvas";
import FooterCanvas from "../sections/footer-canvas";
import { useBuilderStore } from "@/src/builder/store/use-builder-store";
import { DEFAULT_HOME_SECTIONS } from "@/src/templates/default-template/config";

// Section id -> canvas component. Each canvas reads its own props from the
// builder store (sectionProps), so they render as-is here.
const SECTION_CANVASES: Record<string, React.ComponentType> = {
  "hero-1": HeroCanvas,
  "items-group": ItemsGroupCanvas,
  "featured-1": FeaturedCanvas,
  "categories-1": CategoriesCanvas,
  "footer-1": FooterCanvas,
};

const HomeCanvas = () => {
  const pageSections = useBuilderStore((state) => state.pageSections);

  const sections =
    (pageSections.home && pageSections.home.length > 0
      ? pageSections.home
      : DEFAULT_HOME_SECTIONS) || DEFAULT_HOME_SECTIONS;

  return (
    <div>
      {sections.map((sectionId) => {
        const SectionComponent = SECTION_CANVASES[sectionId];
        if (!SectionComponent) return null;
        return (
          <div key={sectionId} className="w-full @container">
            <SectionComponent />
          </div>
        );
      })}
    </div>
  );
};

export default HomeCanvas;