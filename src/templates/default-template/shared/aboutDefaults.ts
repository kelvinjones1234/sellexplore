// src/templates/default-template/shared/aboutDefaults.ts
//
// Single source of truth for the About page's unsaved default content. Both
// the builder canvas (AboutCanvas) and the public storefront (AboutUI) resolve
// editable text from the same shared placeholders, so with no saved layout
// content the two render identical copy. Sellers override these by editing the
// text nodes in the builder, which persists to layout.content.

export interface AboutPageDefaults {
  title: string;
  intro: string;
  challengeLabel: string;
  offerTitle: string;
  offerDesc: string;
  offerStory: string;
}

// The store name is interpolated when available (both sides pass the same
// store), falling back to "our store" so the canvas with an empty name still
// reads naturally.
export function resolveAboutDefaults(storeName = ""): AboutPageDefaults {
  const name = storeName.trim() || "our store";
  return {
    title: "Our Story",
    intro: `Welcome to ${name} — where quality meets everyday living.`,
    challengeLabel: "The Challenge",
    offerTitle: "What We Offer",
    offerDesc: `We specialize in delivering great products and experiences at ${name}.`,
    offerStory: `Learn more about ${name} and what makes us different.`,
  };
}