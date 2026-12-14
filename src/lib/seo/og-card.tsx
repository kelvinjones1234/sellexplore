import { ImageResponse } from "next/og";
import {
  RIFF_BRAND_COLORS,
  RIFF_LOGO_SVG_DATA,
} from "@/src/lib/brand/logo";

export const OG_CARD_ALT = "Riff";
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
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: RIFF_BRAND_COLORS.orange,
        }}
      >
        <RiffLogoVector
          color={RIFF_BRAND_COLORS.white}
          width={486}
          height={372}
        />
      </div>
    ),
    {
      ...OG_CARD_SIZE,
    },
  );
}
