// src/lib/brand/logo.ts
//
// Shared brand geometry, color tokens, and canonical asset paths for Riff.
// Pure TypeScript with zero React/Next/Prisma runtime dependencies so it can
// be imported safely by UI components, SEO helpers, OG renderers, emails, and tests.

export const RIFF_LOGO_VIEWBOX = "-25 45 405 310";
export const RIFF_LOGO_WIDTH = 405;
export const RIFF_LOGO_HEIGHT = 310;
export const RIFF_LOGO_ASPECT_RATIO = RIFF_LOGO_WIDTH / RIFF_LOGO_HEIGHT;

export const RIFF_LOGO_SVG_DATA = {
  viewBox: RIFF_LOGO_VIEWBOX,
  width: RIFF_LOGO_WIDTH,
  height: RIFF_LOGO_HEIGHT,
  paths: [
    {
      d: "M-10 130 C14 120 30 128 36 150 L60 272 C66 296 80 300 100 300 L340 300",
      strokeWidth: 19,
      strokeLinecap: "round" as const,
      strokeLinejoin: "round" as const,
    },
    {
      d: "M55 215 C80 200 100 170 108 140 C112 158 135 150 160 145 C150 170 140 195 142 212 C150 232 180 200 198 148 C190 180 180 215 195 220 C208 224 223 212 232 200 C242 187 287 140 291 90 C293 55 265 60 259 105 L243 225 C237 268 211 272 217 244 C223 222 245 212 265 208 C320 210 362 140 366 90 C368 55 340 60 334 105 L318 225 C312 268 286 272 292 244 C298 222 320 212 340 208",
      strokeWidth: 19,
      strokeLinecap: "round" as const,
      strokeLinejoin: "round" as const,
    },
  ],
  circles: [
    { cx: 207, cy: 112, r: 18 },
    { cx: 112, cy: 332, r: 21 },
    { cx: 312, cy: 332, r: 21 },
  ],
} as const;

export const RIFF_BRAND_COLORS = {
  orange: "#BC5633",
  orangeHover: "#A34828",
  white: "#FFFFFF",
  darkHero: "#542211",
  canvas: "#F2F4F5",
  warmSand: "#EFE4DD",
  ink: "#000000",
  muted: "#787574",
  border: "#EBEBEB",
  brandSoft: "#FAF0EC",
  brandBorder: "#EBCBC0",
} as const;

export const RIFF_BRAND_ASSETS = {
  logoOrangeSvg: "/logo-orange.svg",
  logoWhiteSvg: "/logo-white.svg",
  logoOrangePng: "/logo-orange.png",
  logoWhitePng: "/logo-white.png",
  logoSchemaPng: "/logo-schema.png",
  iconSvg: "/icon.svg",
  faviconIco: "/favicon.ico",
  favicon16: "/favicon-16x16.png",
  favicon32: "/favicon-32x32.png",
  favicon48: "/favicon-48x48.png",
  appleTouchIcon: "/apple-touch-icon.png",
  icon192: "/icon-192.png",
  icon512: "/icon-512.png",
  iconMaskable192: "/icon-maskable-192.png",
  iconMaskable512: "/icon-maskable-512.png",
  ogImage: "/opengraph-image",
  twitterImage: "/twitter-image",
} as const;
