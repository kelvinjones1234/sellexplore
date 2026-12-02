// Single source of truth for the About page's unsaved default content. Both
// the builder canvas and the public storefront resolve editable text from the
// same shared placeholders, so with no saved layout content the two render
// identical copy.

export interface AboutPageDefaults {
  title: string;
  intro: string;
  challengeLabel: string;
  offerTitle: string;
  offerDesc: string;
  offerStory: string;
}

export const DEFAULT_ABOUT_HERO_IMAGE =
  "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&q=80&w=1600";

export const ABOUT_MASONRY_IMAGES = [
  {
    src: "https://images.unsplash.com/photo-1600880292203-757bb62b4baf?auto=format&fit=crop&q=80&w=800",
    aspect: "aspect-[4/5]",
  },
  {
    src: "https://images.unsplash.com/photo-1573164713988-8665fc963095?auto=format&fit=crop&q=80&w=800",
    aspect: "aspect-[4/3]",
  },
  {
    src: "https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&q=80&w=800",
    aspect: "aspect-square",
  },
  {
    src: "https://images.unsplash.com/photo-1600880292089-90a7e086ee0c?auto=format&fit=crop&q=80&w=800",
    aspect: "aspect-[3/4]",
  },
  {
    src: "https://images.unsplash.com/photo-1556761175-4b46a572b786?auto=format&fit=crop&q=80&w=800",
    aspect: "aspect-[4/5]",
  },
  {
    src: "https://images.unsplash.com/photo-1517048676732-d65bc937f952?auto=format&fit=crop&q=80&w=800",
    aspect: "aspect-[4/3]",
  },
];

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
