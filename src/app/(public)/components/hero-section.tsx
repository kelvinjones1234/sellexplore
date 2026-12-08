// "use client";

// import { useState, useEffect } from "react";
// import Image from "next/image";
// import GetStartedButton from "./get-started-button";

// type HeadlineSegment = {
//   text: string;
//   tone?: "default" | "emphasis" | "accent";
// };

// type HeroHeadline = {
//   id: string;
//   lines: readonly (readonly HeadlineSegment[])[];
// };

// const HERO_HEADLINES: readonly HeroHeadline[] = [
//   {
//     id: "payment-confirmed",
//     lines: [
//       [
//         { text: "Less " },
//         { text: "“I’ll get back to you.”", tone: "emphasis" },
//       ],
//       [
//         { text: "More " },
//         { text: "“Payment confirmed.”", tone: "accent" },
//       ],
//     ],
//   },
//   {
//     id: "whatsapp-status",
//     lines: [
//       [
//         { text: "Your " },
//         { text: "WhatsApp status", tone: "emphasis" },
//         { text: " is tired." },
//       ],
//       [{ text: "Give your business" }],
//       [{ text: "a real home.", tone: "accent" }],
//     ],
//   },
//   {
//     id: "credit-alerts",
//     lines: [
//       [{ text: "Turn endless" }],
//       [{ text: "“hm?”", tone: "emphasis" }, { text: " DMs into" }],
//       [{ text: "instant credit alerts.", tone: "accent" }],
//     ],
//   },
// ];
// const ROTATION_MS = 5000;

// const CONSTELLATION_TILES = [
//   { src: "/image1.jpg", offset: "md:-translate-y-1.5" },
//   { src: "/image3.jpg", offset: "md:translate-y-1.5" },
//   { src: "/image4.jpg", offset: "md:-translate-y-1.5" },
//   { src: "/image6.jpg", offset: "md:translate-y-1.5" },
// ];

// const TONE_CLASSES: Record<NonNullable<HeadlineSegment["tone"]>, string> = {
//   default: "",
//   emphasis: "italic font-normal text-[#E5CFC6]",
//   accent: "text-[var(--color-brand-primary)]",
// };

// const HeroSection = () => {
//   const [activeIndex, setActiveIndex] = useState(0);
//   const [isHovered, setIsHovered] = useState(false);
//   const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

//   useEffect(() => {
//     const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
//     setPrefersReducedMotion(mediaQuery.matches);

//     const handleChange = (event: MediaQueryListEvent) => {
//       setPrefersReducedMotion(event.matches);
//     };

//     mediaQuery.addEventListener("change", handleChange);
//     return () => mediaQuery.removeEventListener("change", handleChange);
//   }, []);

//   useEffect(() => {
//     if (isHovered || prefersReducedMotion) return;

//     const timer = window.setTimeout(() => {
//       setActiveIndex((prev) => (prev + 1) % HERO_HEADLINES.length);
//     }, ROTATION_MS);

//     return () => window.clearTimeout(timer);
//   }, [activeIndex, isHovered, prefersReducedMotion]);

//   return (
//     <section className="pt-6 sm:pt-12 lg:pt-14 pb-6 sm:pb-10 max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8">
//       {/* Floating Showcase Constellation */}
//       <div className="hidden md:grid grid-cols-4 gap-4 items-end mb-10 sm:mb-12 max-w-[840px] mx-auto">
//         {CONSTELLATION_TILES.map((tile) => (
//           <div
//             key={tile.src}
//             className={`card-elevated p-2 transition-transform duration-200 hover:-translate-y-1 ${tile.offset}`}
//           >
//             <div className="relative aspect-[4/3] w-full overflow-hidden card-media-inner bg-[var(--color-canvas-mist)]">
//               <Image
//                 src={tile.src}
//                 alt="Riff storefront showcase"
//                 fill
//                 priority
//                 sizes="200px"
//                 className="object-cover"
//               />
//             </div>
//           </div>
//         ))}
//       </div>

//       {/* Centered Editorial Copy */}
//       <div className="text-center max-w-[980px] mx-auto">
//         <h1
//           onMouseEnter={() => setIsHovered(true)}
//           onMouseLeave={() => setIsHovered(false)}
//           className="grid items-center type-display text-white font-semibold text-balance !text-[clamp(2.25rem,7.5vw,4.75rem)] !leading-[1.08] sm:!leading-[1.06] tracking-[-0.035em]"
//         >
//           {HERO_HEADLINES.map((headline, idx) => {
//             const isActive = idx === activeIndex;
//             return (
//               <span
//                 key={headline.id}
//                 aria-hidden={!isActive}
//                 className={`col-start-1 row-start-1 space-y-1 sm:space-y-1.5 transition-[opacity,transform] duration-500 ease-out ${
//                   isActive
//                     ? "opacity-100 translate-y-0"
//                     : "opacity-0 translate-y-3 pointer-events-none select-none"
//                 }`}
//               >
//                 {headline.lines.map((line, lineIdx) => (
//                   <span key={lineIdx} className="block">
//                     {line.map((segment, segIdx) => (
//                       <span
//                         key={segIdx}
//                         className={TONE_CLASSES[segment.tone ?? "default"]}
//                       >
//                         {segment.text}
//                       </span>
//                     ))}
//                   </span>
//                 ))}
//               </span>
//             );
//           })}
//         </h1>

//         <p className="mt-4 sm:mt-6 type-body-lg text-[#E5CFC6] text-balance max-w-[600px] mx-auto">
//           Turn your catalog or a wholesaler’s live stock into a fast storefront
//           found on Google, ready for Paystack or WhatsApp checkout.
//         </p>

//         <div className="mt-6 sm:mt-8 flex justify-center">
//           <GetStartedButton />
//         </div>
//       </div>
//     </section>
//   );
// };

// export default HeroSection;

"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import GetStartedButton from "./get-started-button";

type HeadlineSegment = {
  text: string;
  tone?: "default" | "emphasis" | "accent";
};

type HeroHeadline = {
  id: string;
  lines: readonly (readonly HeadlineSegment[])[];
};

const HERO_HEADLINES: readonly HeroHeadline[] = [
  {
    id: "payment-confirmed",
    lines: [
      [{ text: "Less " }, { text: "“I’ll get", tone: "emphasis" }],
      [{ text: "back to you.”", tone: "emphasis" }],
      [{ text: "More " }, { text: "“Payment", tone: "accent" }],
      [{ text: "confirmed.” ", tone: "accent" }, { text: "Instantly." }],
    ],
  },
  {
    id: "whatsapp-status",
    lines: [
      [{ text: "Your " }, { text: "WhatsApp", tone: "emphasis" }],
      [{ text: "status", tone: "emphasis" }, { text: " is tired." }],
      [{ text: "Give your business" }],
      [{ text: "a real home.", tone: "accent" }],
    ],
  },
  {
    id: "credit-alerts",
    lines: [
      [{ text: "Turn endless " }, { text: "“hm?”", tone: "emphasis" }],
      [{ text: "DMs into instant" }],
      [{ text: "credit alerts.", tone: "accent" }],
    ],
  },
];
const ROTATION_MS = 5000;

const CONSTELLATION_TILES = [
  { src: "/image1.jpg", offset: "md:-translate-y-1.5" },
  { src: "/image3.jpg", offset: "md:translate-y-1.5" },
  { src: "/image4.jpg", offset: "md:-translate-y-1.5" },
  { src: "/image6.jpg", offset: "md:translate-y-1.5" },
];

const TONE_CLASSES: Record<NonNullable<HeadlineSegment["tone"]>, string> = {
  default: "",
  emphasis: "italic font-normal text-[#E5CFC6]",
  accent: "text-[var(--color-brand-primary)]",
};

const HeroSection = () => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncPreference = () => setPrefersReducedMotion(mediaQuery.matches);
    syncPreference();

    const handleChange = (event: MediaQueryListEvent) => {
      setPrefersReducedMotion(event.matches);
    };

    mediaQuery.addEventListener("change", handleChange);
    return () => mediaQuery.removeEventListener("change", handleChange);
  }, []);

  useEffect(() => {
    if (isHovered || prefersReducedMotion) return;

    const timer = window.setTimeout(() => {
      setActiveIndex((prev) => (prev + 1) % HERO_HEADLINES.length);
    }, ROTATION_MS);

    return () => window.clearTimeout(timer);
  }, [activeIndex, isHovered, prefersReducedMotion]);

  return (
    <section className="pt-6 sm:pt-12 lg:pt-14 pb-6 sm:pb-10 max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8">
     
      {/* Centered Editorial Copy */}
      <div className="text-center max-w-[980px] mx-auto">
        <h1
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
          className="grid items-center type-display text-white font-semibold !text-[clamp(1.75rem,8vw,4.75rem)] !leading-[1.08] sm:!leading-[1.06] tracking-[-0.035em]"
        >
          {HERO_HEADLINES.map((headline, idx) => {
            const isActive = idx === activeIndex;
            return (
              <span
                key={headline.id}
                aria-hidden={!isActive}
                className={`col-start-1 row-start-1 space-y-1 sm:space-y-1.5 transition-[opacity,transform] duration-500 ease-out ${
                  isActive
                    ? "opacity-100 translate-y-0"
                    : "opacity-0 translate-y-3 pointer-events-none select-none"
                }`}
              >
                {headline.lines.map((line, lineIdx) => (
                  <span key={lineIdx} className="block whitespace-nowrap">
                    {line.map((segment, segIdx) => (
                      <span
                        key={segIdx}
                        className={TONE_CLASSES[segment.tone ?? "default"]}
                      >
                        {segment.text}
                      </span>
                    ))}
                  </span>
                ))}
              </span>
            );
          })}
        </h1>

        <p className="mt-4 sm:mt-6 type-body-lg text-[#E5CFC6] text-balance max-w-[600px] mx-auto">
          Turn your catalog or a wholesaler’s live stock into a fast storefront
          found on Google, ready for Paystack or WhatsApp checkout.
        </p>

        <div className="mt-6 sm:mt-8 flex justify-center">
          <GetStartedButton />
        </div>
      </div>
    </section>
  );
};

export default HeroSection;
