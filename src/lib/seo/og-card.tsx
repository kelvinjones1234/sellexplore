import { ImageResponse } from "next/og";
import {
  RIFF_BRAND_COLORS,
  RIFF_LOGO_SVG_DATA,
} from "@/src/lib/brand/logo";

export const OG_CARD_ALT = "Riff — Instant Storefronts & Live Wholesale Stock";
export const OG_CARD_SIZE = {
  width: 1200,
  height: 630,
} as const;
export const OG_CARD_CONTENT_TYPE = "image/png";

function RiffLogoVector({
  color,
  width,
  height,
}: {
  color: string;
  width: number;
  height: number;
}) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${RIFF_LOGO_SVG_DATA.width} ${RIFF_LOGO_SVG_DATA.height}`}
      width={width}
      height={height}
    >
      <g transform="translate(25, -45)">
        {RIFF_LOGO_SVG_DATA.paths.map((p, index) => (
          <path
            key={index}
            d={p.d}
            fill="none"
            stroke={color}
            strokeWidth={p.strokeWidth}
            strokeLinecap={p.strokeLinecap}
            strokeLinejoin={p.strokeLinejoin}
          />
        ))}
        {RIFF_LOGO_SVG_DATA.circles.map((c, index) => (
          <circle
            key={index}
            cx={c.cx}
            cy={c.cy}
            r={c.r}
            fill={color}
          />
        ))}
      </g>
    </svg>
  );
}

export function renderRiffOgCard(): ImageResponse {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: RIFF_BRAND_COLORS.white,
          color: RIFF_BRAND_COLORS.ink,
          fontFamily: "sans-serif",
        }}
      >
        {/* Top Riff Orange brand accent strip */}
        <div
          style={{
            width: "100%",
            height: "8px",
            display: "flex",
            backgroundColor: RIFF_BRAND_COLORS.orange,
          }}
        />

        {/* Main padded content frame */}
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            padding: "52px 72px 56px 72px",
          }}
        >
          {/* Header row: Official Orange Riff Logo + Location Pill */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
              }}
            >
              <RiffLogoVector
                color={RIFF_BRAND_COLORS.orange}
                width={128}
                height={98}
              />
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                padding: "10px 20px",
                borderRadius: "9999px",
                backgroundColor: RIFF_BRAND_COLORS.brandSoft,
                border: `1px solid ${RIFF_BRAND_COLORS.brandBorder}`,
                color: RIFF_BRAND_COLORS.orange,
                fontSize: "15px",
                fontWeight: 700,
                letterSpacing: "0.08em",
              }}
            >
              NIGERIA COMMERCE
            </div>
          </div>

          {/* Focal headline */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "18px",
              maxWidth: "980px",
            }}
          >
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                fontSize: "62px",
                fontWeight: 700,
                lineHeight: 1.08,
                letterSpacing: "-0.04em",
              }}
            >
              <span style={{ color: RIFF_BRAND_COLORS.ink }}>
                Instant Storefronts &amp;
              </span>
              <span style={{ color: RIFF_BRAND_COLORS.orange }}>
                Live Wholesale Stock
              </span>
            </div>

            <div
              style={{
                display: "flex",
                fontSize: "24px",
                lineHeight: 1.4,
                color: "#5C5654",
                maxWidth: "860px",
              }}
            >
              Launch in minutes. Accept direct NGN payments, WhatsApp orders,
              and sync live wholesale catalogs across Nigeria.
            </div>
          </div>

          {/* Bottom feature pills & White Logo on Orange Domain Badge */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "12px",
              }}
            >
              {[
                "Instant Storefronts",
                "Paystack & WhatsApp",
                "Wholesale Stock Sync",
              ].map((label) => (
                <div
                  key={label}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    padding: "10px 18px",
                    borderRadius: "9999px",
                    backgroundColor: RIFF_BRAND_COLORS.canvas,
                    border: `1px solid ${RIFF_BRAND_COLORS.border}`,
                    color: RIFF_BRAND_COLORS.ink,
                    fontSize: "17px",
                    fontWeight: 600,
                  }}
                >
                  {label}
                </div>
              ))}
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "10px",
                padding: "10px 20px",
                borderRadius: "9999px",
                backgroundColor: RIFF_BRAND_COLORS.orange,
              }}
            >
              <RiffLogoVector
                color={RIFF_BRAND_COLORS.white}
                width={30}
                height={23}
              />
              <span
                style={{
                  fontSize: "20px",
                  fontWeight: 700,
                  color: RIFF_BRAND_COLORS.white,
                  letterSpacing: "-0.02em",
                }}
              >
                riff.shop
              </span>
            </div>
          </div>
        </div>
      </div>
    ),
    {
      ...OG_CARD_SIZE,
    },
  );
}
