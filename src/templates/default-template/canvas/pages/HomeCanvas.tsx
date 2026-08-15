"use client";

import React from "react";
import CategoriesCanvas from "../sections/CategoriesCanvas";
import FeaturedCanvas from "../sections/FeaturedCanvas";
import ItemsGroupCanvas from "../sections/ItemsGroupCanvas";
import HeroCanvas from "../sections/HeroCanvas";
import FooterCanvas from "../sections/FooterCanvas";
import { useBuilderStore } from "@/src/builder/store/useBuilderStore";
import { DEFAULT_HOME_SECTIONS } from "../../config";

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