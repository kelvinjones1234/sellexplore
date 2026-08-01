"use client";
import React, { useState, useEffect } from "react";
import Image from "next/image";
import GetStartedButton from "./GetStartedButton";

const HeroSection = () => {
  const [displayText, setDisplayText] = useState("");
  const [currentWordIndex, setCurrentWordIndex] = useState(0);
  const [isDeleting, setIsDeleting] = useState(false);
  const [typingSpeed, setTypingSpeed] = useState(150);

  const socialPlatforms = ["facebook", "twitter", "whatsapp", "social media"];

  useEffect(() => {
    const handleTyping = () => {
      const currentWord = socialPlatforms[currentWordIndex];
      if (!isDeleting) {
        setDisplayText(currentWord.substring(0, displayText.length + 1));
        setTypingSpeed(100 + Math.random() * 100);
        if (displayText === currentWord) {
          setTimeout(() => setIsDeleting(true), 2000);
          return;
        }
      } else {
        setDisplayText(currentWord.substring(0, displayText.length - 1));
        setTypingSpeed(50);
        if (displayText === "") {
          setIsDeleting(false);
          setCurrentWordIndex((prev) => (prev + 1) % socialPlatforms.length);
          setTypingSpeed(500);
        }
      }
    };
    const timer = setTimeout(handleTyping, typingSpeed);
    return () => clearTimeout(timer);
  }, [displayText, isDeleting, currentWordIndex, typingSpeed]);

  return (
    <section className="relative h-auto overflow-hidden">
      <style jsx>{`
        /* FIX: Explicitly disable transitions on color-related properties 
          to prevent the "fade" effect during theme toggling.
        */
        .no-color-transition,
        .no-color-transition * {
          transition: none !important;
        }

        .hero-text-shadow {
          text-shadow:
            0 2px 10px rgba(0, 0, 0, 0.5),
            0 5px 20px rgba(0, 0, 0, 0.3);
        }

        /* ANIMATION FIX: Use transition-property to only animate 
          what's necessary for the entrance effect.
        */
        .fade-in {
          animation: fadeInUp 1.2s ease-out forwards;
          opacity: 0;
          transform: translateY(30px);
          transition-property: transform, opacity;
        }

        .fade-in-delayed {
          animation: fadeInUp 1.2s ease-out 0.3s forwards;
          opacity: 0;
          transform: translateY(30px);
          transition-property: transform, opacity;
        }

        .fade-in-more-delayed {
          animation: fadeInUp 1.2s ease-out 0.6s forwards;
          opacity: 0;
          transform: translateY(30px);
          transition-property: transform, opacity;
        }

        .typewriter::after {
          content: "|";
          display: inline-block;
          animation: blink 1s infinite;
          color: var(--color-brand-primary);
          margin-left: 2px;
        }

        .social-text {
          color: var(--color-brand-primary);
          position: relative;
          min-width: 140px;
          display: inline-block;
          text-align: left;
          /* Ensure no transition on the text color itself */
          transition: none !important;
        }

        .hero-title {
          color: #ffffff;
        }

        .hero-subtitle {
          animation: slideInFromBottom 1s ease-out 0.8s forwards;
          opacity: 0;
          transform: translateY(20px);
          color: #cbd5e1;
        }

        .cta-button {
          animation: scaleIn 0.8s ease-out 1.2s forwards;
          opacity: 0;
          transform: scale(0.8);
        }

        @keyframes fadeInUp {
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes slideInFromBottom {
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes scaleIn {
          to {
            opacity: 1;
            transform: scale(1);
          }
        }

        @keyframes blink {
          0%,
          50% {
            opacity: 1;
          }
          51%,
          100% {
            opacity: 0;
          }
        }
      `}</style>

      <div className="relative z-10 pt-[3rem] md:pt-[10rem]">
        <div className="absolute inset-0 w-full h-full pointer-events-none z-0 pt-[10rem]">
          <div className="flex w-full h-full">
            <div className="relative w-[900px] top-20 h-[350px] md:w-[900px] md:h-[600px]">
              <Image
                src="/images/img4.png"
                alt="Background graphic"
                fill
                className="object-contain mix-blend-overlay opacity-60"
                priority
              />
            </div>
            <div className="relative w-[900px] h-[350px] md:w-[900px] md:h-[600px]">
              <Image
                src="/images/img1.png"
                alt="Background graphic"
                fill
                className="object-contain mix-blend-overlay opacity-60"
                priority
              />
            </div>
          </div>
          {/* The gradient background is static here, 
              but the transition: none ensures the overall container 
              doesn't flicker during class changes.
          */}
          <div className="absolute inset-0 z-[1] bg-gradient-to-br from-[#1e293b] via-[#1e3a5f] to-[#c2410c] opacity-80" />
        </div>

        <div className="relative top-0 w-full justify-center flex flex-col z-20 py-20">
          <div className="flex-1 flex flex-col justify-center">
            <div className="text-center px-4">
              {/* Added no-color-transition here to protect the whole text block */}
              <div className="no-color-transition container-padding text-white">
                <h1 className="text-[clamp(2rem,7vw,4rem)] text-white font-light leading-[clamp(2.5rem,7.5vw,4.5rem)] mb-6">
                  Get found on <br />
                  <span className="font-bold fade-in-delayed">google</span> and
                  Sell <br />
                  easily on{" "}
                  <span className="font-bold typewriter social-text fade-in-more-delayed">
                    {displayText}
                  </span>
                </h1>

                <p className="text-[clamp(1rem,2vw,1.5rem)] mx-auto max-w-[500px] lg:max-w-[700px] font-medium ">
                  If customers can't find you online, your business is
                  invisible. Put your brand on Google with a professional
                  website and a product catalog that makes buying effortless.
                </p>

                <div className="w-full flex justify-center mt-10 cta-button">
                  <div className="drop-shadow-2xl">
                    <GetStartedButton />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default HeroSection;
