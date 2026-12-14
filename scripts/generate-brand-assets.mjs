import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const ROOT_DIR = process.cwd();
const PUBLIC_DIR = path.join(ROOT_DIR, "public");

const BRAND_ORANGE_RGB = { r: 188, g: 86, b: 51, alpha: 1 };
const PURE_WHITE_RGB = { r: 255, g: 255, b: 255, alpha: 1 };
const TRANSPARENT_RGB = { r: 0, g: 0, b: 0, alpha: 0 };

const LOGO_VIEWBOX_MIN_X = -25;
const LOGO_VIEWBOX_MIN_Y = 45;
const LOGO_VIEWBOX_W = 405;
const LOGO_VIEWBOX_H = 310;

const LOGO_PATHS = [
  "M-10 130 C14 120 30 128 36 150 L60 272 C66 296 80 300 100 300 L340 300",
  "M55 215 C80 200 100 170 108 140 C112 158 135 150 160 145 C150 170 140 195 142 212 C150 232 180 200 198 148 C190 180 180 215 195 220 C208 224 223 212 232 200 C242 187 287 140 291 90 C293 55 265 60 259 105 L243 225 C237 268 211 272 217 244 C223 222 245 212 265 208 C320 210 362 140 366 90 C368 55 340 60 334 105 L318 225 C312 268 286 272 292 244 C298 222 320 212 340 208",
];

const LOGO_CIRCLES = [
  { cx: 207, cy: 112, r: 18 },
  { cx: 112, cy: 332, r: 21 },
  { cx: 312, cy: 332, r: 21 },
];

function stripSvgMetadata(svgText) {
  return svgText.replace(/<metadata>[\s\S]*?<\/metadata>/g, "");
}

function buildRoundedIconSvg({ size = 512, rx = 112, fillRatio = 0.76 } = {}) {
  const scale = (size * fillRatio) / LOGO_VIEWBOX_W;
  const scaledW = LOGO_VIEWBOX_W * scale;
  const scaledH = LOGO_VIEWBOX_H * scale;
  const tx = (size - scaledW) / 2 - LOGO_VIEWBOX_MIN_X * scale;
  const ty = (size - scaledH) / 2 - LOGO_VIEWBOX_MIN_Y * scale;

  const pathElements = LOGO_PATHS.map(
    (d) =>
      `    <path d="${d}" fill="none" stroke="#FFFFFF" stroke-width="19" stroke-linecap="round" stroke-linejoin="round" />`,
  ).join("\n");

  const circleElements = LOGO_CIRCLES.map(
    (c) =>
      `    <circle cx="${c.cx}" cy="${c.cy}" r="${c.r}" fill="#FFFFFF" />`,
  ).join("\n");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" rx="${rx}" fill="#BC5633" />
  <g transform="translate(${tx.toFixed(4)} ${ty.toFixed(4)}) scale(${scale.toFixed(6)})">
${pathElements}
${circleElements}
  </g>
</svg>
`;
}

/**
 * Renders an SVG buffer onto a transparent PNG at the target inner bounds,
 * then composites it centered onto a background canvas so white SVGs never
 * flatten onto an opaque white box.
 */
async function renderLogoOnCanvas({
  svgBuffer,
  canvasWidth,
  canvasHeight,
  logoWidth,
  logoHeight,
  background,
}) {
  const logoLayer = await sharp(svgBuffer, { density: 600 })
    .resize(logoWidth, logoHeight, {
      fit: "contain",
      background: TRANSPARENT_RGB,
    })
    .png()
    .toBuffer();

  const left = Math.round((canvasWidth - logoWidth) / 2);
  const top = Math.round((canvasHeight - logoHeight) / 2);

  return sharp({
    create: {
      width: canvasWidth,
      height: canvasHeight,
      channels: 4,
      background,
    },
  })
    .composite([{ input: logoLayer, left, top }])
    .png()
    .toBuffer();
}

/**
 * Builds a standard multi-image ICO container wrapping PNG frames.
 */
function packIcoFromPngBuffers(frames) {
  const headerSize = 6;
  const dirEntrySize = 16;
  const dirSize = headerSize + dirEntrySize * frames.length;

  const header = Buffer.alloc(headerSize);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type = 1 (icon)
  header.writeUInt16LE(frames.length, 4);

  const dirEntries = [];
  let offset = dirSize;

  for (const frame of frames) {
    const entry = Buffer.alloc(dirEntrySize);
    entry.writeUInt8(frame.size >= 256 ? 0 : frame.size, 0);
    entry.writeUInt8(frame.size >= 256 ? 0 : frame.size, 1);
    entry.writeUInt8(0, 2); // color palette
    entry.writeUInt8(0, 3); // reserved
    entry.writeUInt16LE(1, 4); // color planes
    entry.writeUInt16LE(32, 6); // bits per pixel
    entry.writeUInt32LE(frame.data.length, 8);
    entry.writeUInt32LE(offset, 12);
    dirEntries.push(entry);
    offset += frame.data.length;
  }

  return Buffer.concat([header, ...dirEntries, ...frames.map((f) => f.data)]);
}

async function main() {
  const orangeSvgRaw = await fs.readFile(
    path.join(PUBLIC_DIR, "logo-orange.svg"),
    "utf8",
  );
  const whiteSvgRaw = await fs.readFile(
    path.join(PUBLIC_DIR, "logo-white.svg"),
    "utf8",
  );

  const orangeSvgBuf = Buffer.from(stripSvgMetadata(orangeSvgRaw), "utf8");
  const whiteSvgBuf = Buffer.from(stripSvgMetadata(whiteSvgRaw), "utf8");

  // 1. Scalable rounded SVG favicon / app icon
  const iconSvgText = buildRoundedIconSvg({ size: 512, rx: 112, fillRatio: 0.76 });
  const iconSvgBuf = Buffer.from(iconSvgText, "utf8");
  await fs.writeFile(path.join(PUBLIC_DIR, "icon.svg"), iconSvgText, "utf8");

  // 2. Favicons (16, 32, 48) + multi-size favicon.ico
  const faviconSizes = [16, 32, 48];
  const icoFrames = [];
  for (const size of faviconSizes) {
    const pngBuf = await sharp(iconSvgBuf, { density: 600 })
      .resize(size, size, { fit: "contain", background: TRANSPARENT_RGB })
      .png()
      .toBuffer();
    await fs.writeFile(
      path.join(PUBLIC_DIR, `favicon-${size}x${size}.png`),
      pngBuf,
    );
    icoFrames.push({ size, data: pngBuf });
  }
  const icoBuf = packIcoFromPngBuffers(icoFrames);
  await fs.writeFile(path.join(PUBLIC_DIR, "favicon.ico"), icoBuf);

  // 3. Standard PWA icons (rounded Riff Orange tile, 76% white logo)
  for (const size of [192, 512]) {
    const pngBuf = await sharp(iconSvgBuf, { density: 600 })
      .resize(size, size, { fit: "contain", background: TRANSPARENT_RGB })
      .png()
      .toBuffer();
    await fs.writeFile(path.join(PUBLIC_DIR, `icon-${size}.png`), pngBuf);
  }

  // 4. Apple touch icon (180x180 opaque #BC5633, 74% white logo)
  const appleLogoW = Math.round(180 * 0.74);
  const appleLogoH = Math.round((appleLogoW * LOGO_VIEWBOX_H) / LOGO_VIEWBOX_W);
  const appleBuf = await renderLogoOnCanvas({
    svgBuffer: whiteSvgBuf,
    canvasWidth: 180,
    canvasHeight: 180,
    logoWidth: appleLogoW,
    logoHeight: appleLogoH,
    background: BRAND_ORANGE_RGB,
  });
  await fs.writeFile(path.join(PUBLIC_DIR, "apple-touch-icon.png"), appleBuf);

  // 5. Maskable PWA icons (opaque #BC5633, 58% white logo inside 80% safe zone)
  for (const size of [192, 512]) {
    const logoW = Math.round(size * 0.58);
    const logoH = Math.round((logoW * LOGO_VIEWBOX_H) / LOGO_VIEWBOX_W);
    const maskableBuf = await renderLogoOnCanvas({
      svgBuffer: whiteSvgBuf,
      canvasWidth: size,
      canvasHeight: size,
      logoWidth: logoW,
      logoHeight: logoH,
      background: BRAND_ORANGE_RGB,
    });
    await fs.writeFile(
      path.join(PUBLIC_DIR, `icon-maskable-${size}.png`),
      maskableBuf,
    );
  }

  // 6. High-res transparent PNG logos (810x620 with breathing room)
  const logoOrangePng = await renderLogoOnCanvas({
    svgBuffer: orangeSvgBuf,
    canvasWidth: 810,
    canvasHeight: 620,
    logoWidth: 778,
    logoHeight: 596,
    background: TRANSPARENT_RGB,
  });
  await fs.writeFile(path.join(PUBLIC_DIR, "logo-orange.png"), logoOrangePng);

  const logoWhitePng = await renderLogoOnCanvas({
    svgBuffer: whiteSvgBuf,
    canvasWidth: 810,
    canvasHeight: 620,
    logoWidth: 778,
    logoHeight: 596,
    background: TRANSPARENT_RGB,
  });
  await fs.writeFile(path.join(PUBLIC_DIR, "logo-white.png"), logoWhitePng);

  // 7. Schema.org Organization logo (800x800 white square, 76% orange logo)
  const schemaLogoW = Math.round(800 * 0.76);
  const schemaLogoH = Math.round((schemaLogoW * LOGO_VIEWBOX_H) / LOGO_VIEWBOX_W);
  const logoSchemaPng = await renderLogoOnCanvas({
    svgBuffer: orangeSvgBuf,
    canvasWidth: 800,
    canvasHeight: 800,
    logoWidth: schemaLogoW,
    logoHeight: schemaLogoH,
    background: PURE_WHITE_RGB,
  });
  await fs.writeFile(path.join(PUBLIC_DIR, "logo-schema.png"), logoSchemaPng);

  console.log("Generated all Riff brand assets in public/");
}

main().catch((err) => {
  console.error("Failed to generate brand assets:", err);
  process.exit(1);
});
