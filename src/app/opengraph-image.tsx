import {
  OG_CARD_ALT,
  OG_CARD_CONTENT_TYPE,
  OG_CARD_SIZE,
  renderRiffOgCard,
} from "@/src/lib/seo/og-card";

export const alt = OG_CARD_ALT;
export const size = OG_CARD_SIZE;
export const contentType = OG_CARD_CONTENT_TYPE;

export default function OpenGraphImage() {
  return renderRiffOgCard();
}
