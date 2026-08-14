"use client";

import React from "react";
import CategoriesCanvas from "./Categories";
import FeaturedCanvas from "./Featured";
import ItemsGroupCanvas from "./ItemsGroup";
import Hero from "./Hero";
import FooterCanvas from "../Footer";
import { useBuilderStore } from "@/src/builder/store/useBuilderStore";
import { DEFAULT_HOME_SECTIONS } from "@/src/templates/default-template/sections";

// Section id -> canvas component. Each canvas reads its own props from the
// builder store (sectionProps), so they render as-is here.
const SECTION_CANVASES: Record<string, React.ComponentType> = {
  "hero-1": Hero,
  "items-group": ItemsGroupCanvas,
  "featured-1": FeaturedCanvas,
  "categories-1": CategoriesCanvas,
  "footer-1": FooterCanvas,
};

const LandingPageCanvas = () => {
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
          <div key={sectionId} className="w-full">
            <SectionComponent />
          </div>
        );
      })}
    </div>
  );
};

export default LandingPageCanvas;