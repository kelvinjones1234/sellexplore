"use client";

import React from "react";
import Image from "next/image";
import { TwitterIcon, InstagramIcon, LinkedinIcon } from "@/src/components/icons";

const GeneralFooter = () => {
  return (
    <section className="bg-[var(--color-brand-primary)] text-[var(--color-on-brand)]">
      {/* Top Section */}
      <div className="max-w-[1200px] mx-auto px-4 py-12 grid lg:grid-cols-2 gap-10 items-center">
        {/* Text */}
        <div className="w-full">
          <h2 className="text-2xl md:text-3xl font-semibold leading-snug max-w-[500px]">
            Sellexplore is really easy to use. But, don’t take our word for it,
            watch Tolu setup a Sellexplore Store in{" "}
            {/* Highlighted text: using bold + slight underline for emphasis instead of gray */}
            <span className="font-extrabold underline decoration-wavy decoration-[var(--color-on-brand)]/40">
              2 minutes.
            </span>
          </h2>
          <button className="mt-10 px-6 py-3 bg-[var(--color-on-brand)] text-[var(--color-brand-primary)] font-bold rounded-full hover:opacity-90 transition shadow-lg">
            Ready? Get started →
          </button>
        </div>

        {/* Video/Image */}
        <div className="relative w-full aspect-video rounded-[3rem] bg-[var(--color-bg-surface)] overflow-hidden border-4 border-[var(--color-on-brand)]/20">
          {/* Note: Ensure the image path is correct in your public folder */}
          <Image
            src="/sample-video-thumbnail.jpg"
            alt="Sellexplore demo video"
            fill
            className="object-cover"
          />
          <button className="absolute inset-0 m-auto w-36 h-12 bg-[var(--color-brand-primary)] text-[var(--color-on-brand)] text-sm font-medium rounded-full flex items-center justify-center shadow-xl hover:scale-105 transition-transform border border-[var(--color-on-brand)]/30">
            ▶ Play Video
          </button>
        </div>
      </div>

      {/* Divider with opacity for subtle separation */}
      <hr className="border-[var(--color-on-brand)]/20" />

      {/* Footer Links */}
      <div className="max-w-[1200px] px-4 mx-auto py-12 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-8 text-sm">
        {/* Logo + App Section */}
        <div className="col-span-2 sm:col-span-1">
          <h3 className="font-bold text-lg mb-3">Sellexplore</h3>
          <p className="opacity-90 mb-4 text-sm leading-relaxed">
            Take orders via chat, manage your business & get paid seamlessly
            with Sellexplore.
          </p>
        </div>

        {/* Products */}
        <div>
          <h4 className="font-bold mb-4 opacity-100">PRODUCTS</h4>
          <ul className="space-y-2 opacity-80">
            <li className="hover:opacity-100 cursor-pointer transition-opacity">
              Store Links
            </li>
            <li className="hover:opacity-100 cursor-pointer transition-opacity">
              Orders & Customers
            </li>
            <li className="hover:opacity-100 cursor-pointer transition-opacity">
              Payments & Invoices
            </li>
            <li className="hover:opacity-100 cursor-pointer transition-opacity">
              Invoice Links
            </li>
            <li className="hover:opacity-100 cursor-pointer transition-opacity">
              Find with Sellexplore
            </li>
            <li className="hover:opacity-100 cursor-pointer transition-opacity">
              Deliveries
            </li>
          </ul>
        </div>

        {/* Learn */}
        <div>
          <h4 className="font-bold mb-4 opacity-100">LEARN</h4>
          <ul className="space-y-2 opacity-80">
            <li className="hover:opacity-100 cursor-pointer transition-opacity">
              Why Sellexplore
            </li>
            <li className="hover:opacity-100 cursor-pointer transition-opacity">
              About
            </li>
            <li className="hover:opacity-100 cursor-pointer transition-opacity">
              Pricing
            </li>
            <li className="hover:opacity-100 cursor-pointer transition-opacity">
              Blog
            </li>
            <li className="hover:opacity-100 cursor-pointer transition-opacity">
              Help Articles
            </li>
            <li className="hover:opacity-100 cursor-pointer transition-opacity">
              Privacy Policy
            </li>
          </ul>
        </div>
      </div>

      {/* Bottom Bar */}
      <div className="border-t border-[var(--color-on-brand)]/20">
        <div className="max-w-[1200px] mx-auto px-6 py-6 flex flex-col md:flex-row items-center justify-between gap-4 text-sm opacity-90">
          <p>© 2025 Sellexplore Inc.</p>
          <div className="flex space-x-4">
            <a
              href="#"
              className="hover:opacity-75 transition-opacity p-2 bg-[var(--color-on-brand)]/10 rounded-full"
            >
              <TwitterIcon  />
            </a>
            <a
              href="#"
              className="hover:opacity-75 transition-opacity p-2 bg-[var(--color-on-brand)]/10 rounded-full"
            >
              <InstagramIcon  />
            </a>
            <a
              href="#"
              className="hover:opacity-75 transition-opacity p-2 bg-[var(--color-on-brand)]/10 rounded-full"
            >
              <LinkedinIcon  />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
};

export default GeneralFooter;
