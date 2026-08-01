"use client";

import React from "react";
import CategoriesCanvas from "./Categories";
import FeaturedCanvas from "./Featured";
import ItemsGroupCanvas from "./ItemsGroup";
import Hero from "./Hero";

const LandingPageCanvas = () => {
  return (
    <div>
      <div className="w-full">
        <Hero />
      </div>
      <div className="w-full">
        <ItemsGroupCanvas />
      </div>
      <div className="w-full">
        <FeaturedCanvas />
      </div>
      <div className="w-full">
        <CategoriesCanvas />
      </div>
    </div>
  );
};

export default LandingPageCanvas;
