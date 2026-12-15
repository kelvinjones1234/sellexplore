import type { Metadata } from "next";
import { canonicalUrl } from "@/src/lib/seo/config";
import { buildFallbackOgImage } from "@/src/lib/seo/metadata";
import {
  LegalPageShell,
  type LegalSection,
} from "../components/legal-page-shell"; 

const TITLE = "Terms of Service";
const DESCRIPTION =
  "Read the Riff Commerce Terms of Service governing merchant storefronts, wholesale stock syncing, Paystack payouts, and buyer orders on riff.shop.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: {
    canonical: canonicalUrl("/terms"),
  },
  openGraph: {
    title: `${TITLE} | Riff`,
    description: DESCRIPTION,
    url: canonicalUrl("/terms"),
    images: [buildFallbackOgImage(`${TITLE} — Riff`)],
  },
};

const TERMS_SECTIONS: readonly LegalSection[] = [
  {
    id: "acceptance",
    title: "Acceptance of Terms",
    paragraphs: [
      "By accessing or using Riff Commerce (\"Riff\", \"we\", \"our\", or \"us\"), including creating a storefront, listing or purchasing products, or browsing Explore at riff.shop, you agree to be bound by these Terms of Service.",
      "If you are using Riff on behalf of a business or legal entity, you represent that you have the authority to bind that entity to these terms.",
    ],
  },
  {
    id: "merchant-accounts",
    title: "Merchant Accounts & Storefronts",
    paragraphs: [
      "Merchants are responsible for maintaining the security of their account credentials, accurate store profile details, and all activity occurring under their storefront.",
    ],
    bullets: [
      "You must provide truthful business, contact, and payout bank details.",
      "Storefront slugs and product listings must not impersonate another brand or use reserved platform names.",
      "You are solely responsible for product pricing, stock accuracy, fulfillment timelines, and customer service for orders placed on your store.",
    ],
  },
  {
    id: "payments-payouts",
    title: "Payments, Fees & Payouts",
    paragraphs: [
      "Riff supports online card, bank transfer, and USSD checkout processed through Paystack, as well as direct WhatsApp order workflows configured by the merchant.",
      "Applicable platform transaction fees, subscription plan charges (Free, Grow, or Pro), and settlement schedules are disclosed in your seller dashboard. Payouts settle directly to your verified Nigerian bank account subject to payment processor verification and fraud checks.",
    ],
  },
  {
    id: "wholesale-sync",
    title: "Wholesale Catalogs & Cloned Products",
    paragraphs: [
      "Suppliers who enable wholesale distribution allow verified retail merchants to clone eligible products to their own storefronts within platform markup limits.",
      "Retailers remain responsible for communicating accurate delivery expectations to their customers, while wholesale suppliers are responsible for maintaining accurate stock counts and fulfilling confirmed wholesale orders.",
    ],
  },
  {
    id: "prohibited-items",
    title: "Prohibited Content & Acceptable Use",
    paragraphs: [
      "You may not use Riff to sell illegal, counterfeit, stolen, or restricted goods, or to engage in deceptive pricing, spam, or abusive behavior toward buyers or other merchants.",
      "We reserve the right to suspend storefronts, delist products from Explore, or restrict accounts that violate these terms or applicable Nigerian law.",
    ],
  },
  {
    id: "buyers-orders",
    title: "Buyer Orders & Disputes",
    paragraphs: [
      "When you purchase from a storefront on Riff, your contract of sale is directly with that merchant. Merchants set their own delivery zones, shipping fees, and return policies.",
      "If an order issue arises, please contact the merchant directly using the store contact details on your order confirmation. You may also report suspected fraud or policy violations to Riff support.",
    ],
  },
  {
    id: "liability-changes",
    title: "Limitation of Liability & Updates",
    paragraphs: [
      "Riff provides its platform on an \"as is\" and \"as available\" basis. To the fullest extent permitted by law, Riff is not liable for indirect, incidental, or consequential damages arising from merchant fulfillment, third-party payment outages, or unauthorized account access.",
      "We may update these Terms of Service from time to time. Continued use of Riff after updates take effect constitutes acceptance of the revised terms.",
    ],
  },
];

export default function TermsPage() {
  return (
    <LegalPageShell
      eyebrow="Legal"
      title="Terms of Service"
      subtitle="Clear rules for merchants, wholesale suppliers, and shoppers using Riff Commerce."
      lastUpdated="December 2026"
      sections={TERMS_SECTIONS}
      siblingLink={{ 
        label: "Privacy Policy",
        href: "/privacy",
        description:
          "Learn how Riff collects, uses, and protects account, storefront, and order information.",
      }}
    />
  );
}
