import { ImageResponse } from "next/og";

export const alt = "Riff — Instant Storefronts & Live Wholesale Stock";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#130e30",
          color: "#ffffff",
          fontFamily: "sans-serif",
        }}
      >
        {/* Top solid brand accent strip */}
        <div
          style={{
            width: "100%",
            height: "10px",
            display: "flex",
            backgroundColor: "#FFE228",
          }}
        />

        {/* Main padded content frame */}
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            padding: "56px 72px 60px 72px",
          }}
        >
          {/* Header row */}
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
                gap: "16px",
              }}
            >
              <div
                style={{
                  width: "52px",
                  height: "52px",
                  borderRadius: "14px",
                  backgroundColor: "#FFE228",
                  color: "#130e30",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "30px",
                  fontWeight: 800,
                }}
              >
                R
              </div>
              <span
                style={{
                  fontSize: "34px",
                  fontWeight: 700,
                  letterSpacing: "-0.03em",
                  color: "#ffffff",
                }}
              >
                Riff
              </span>
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                padding: "10px 20px",
                borderRadius: "9999px",
                backgroundColor: "#1E1748",
                border: "1px solid #352B6E",
                color: "#FFE228",
                fontSize: "16px",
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
              gap: "20px",
              maxWidth: "980px",
            }}
          >
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                fontSize: "64px",
                fontWeight: 700,
                lineHeight: 1.08,
                letterSpacing: "-0.04em",
              }}
            >
              <span style={{ color: "#ffffff" }}>Instant Storefronts &amp;</span>
              <span style={{ color: "#FFE228" }}>Live Wholesale Stock</span>
            </div>

            <div
              style={{
                display: "flex",
                fontSize: "24px",
                lineHeight: 1.4,
                color: "#D4D0EC",
                maxWidth: "860px",
              }}
            >
              Launch in minutes. Accept direct NGN payments, WhatsApp orders,
              and sync live wholesale catalogs across Nigeria.
            </div>
          </div>

          {/* Bottom feature pills & domain */}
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
                    backgroundColor: "#1E1748",
                    border: "1px solid #352B6E",
                    color: "#ffffff",
                    fontSize: "18px",
                    fontWeight: 600,
                  }}
                >
                  {label}
                </div>
              ))}
            </div>

            <span
              style={{
                fontSize: "24px",
                fontWeight: 700,
                color: "#FFE228",
                letterSpacing: "-0.02em",
              }}
            >
              riff.shop
            </span>
          </div>
        </div>
      </div>
    ),
    {
      ...size,
    },
  );
}
