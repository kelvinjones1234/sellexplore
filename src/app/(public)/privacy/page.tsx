import type { Metadata } from "next";
import { canonicalUrl } from "@/src/lib/seo/config";
import { buildFallbackOgImage } from "@/src/lib/seo/metadata";
import {
  LegalPageShell,
  type LegalSection,
} from "../components/legal-page-shell";

const TITLE = "Privacy Policy";
const DESCRIPTION =
  "Understand how Riff Commerce collects, stores, and protects merchant, customer, and order data across riff.shop storefronts and Explore.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: {
    canonical: canonicalUrl("/privacy"),
  },
  openGraph: {
    title: `${TITLE} | Riff`,
    description: DESCRIPTION,
    url: canonicalUrl("/privacy"),
    images: [buildFallbackOgImage(`${TITLE} — Riff`)],
  },
};

const PRIVACY_SECTIONS: readonly LegalSection[] = [
  {
    id: "information-we-collect",
    title: "Information We Collect",
    paragraphs: [
      "We collect information you provide directly when you register a merchant account, configure a storefront, place an order, or contact support.",
    ],
    bullets: [
      "Account details: name, email address, phone or WhatsApp number, and encrypted authentication credentials.",
      "Storefront & catalog data: store name, slug, product titles, descriptions, pricing, images, and delivery area settings.",
      "Order & checkout details: customer name, delivery address, phone number, items ordered, and payment reference status.",
      "Usage & device telemetry: basic request logs, storefront analytics events, and session cookies needed to keep Riff secure and reliable.",
    ],
  },
  {
    id: "how-we-use-data",
    title: "How We Use Information",
    paragraphs: [
      "We use collected information strictly to operate, secure, and improve Riff Commerce for merchants and shoppers.",
    ],
    bullets: [
      "Powering storefronts, cart checkout, order confirmations, invoices, and WhatsApp order alerts.",
      "Processing payments and bank settlements through our payment partner, Paystack.",
      "Surfacing active, verified stores and products in the Explore marketplace directory.",
      "Detecting fraud, preventing abuse, and enforcing platform safety policies.",
    ],
  },
  {
    id: "payments-and-third-parties",
    title: "Payment Processors & Service Providers",
    paragraphs: [
      "Card and bank transfer details entered at checkout are processed directly by Paystack. Riff does not store raw card numbers or banking PINs on our servers.",
      "We share only the minimum data required with infrastructure providers (such as cloud media storage, transactional email delivery, and payment gateways) to deliver the service.",
    ],
  },
  {
    id: "data-sharing",
    title: "How Storefronts Share Order Data",
    paragraphs: [
      "When a shopper places an order on a Riff storefront, the customer's name, contact details, and delivery address are shared with that specific merchant so they can fulfill the order.",
      "We never sell merchant or shopper personal data to third-party data brokers or advertisers.",
    ],
  },
  {
    id: "retention-and-security",
    title: "Data Retention & Security",
    paragraphs: [
      "We retain account and transaction records for as long as your store is active or as required to meet financial, tax, and dispute-resolution obligations.",
      "Riff uses HTTPS encryption in transit, hashed passwords, role-based access controls, and audit logging on sensitive administrative actions.",
    ],
  },
  {
    id: "your-rights",
    title: "Your Choices & Rights",
    paragraphs: [
      "Merchants can update store profile details, product listings, and notification preferences directly from the seller dashboard at any time.",
      "To request access to, correction of, or deletion of your personal data, please reach out to our support team using your registered account email.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <LegalPageShell
      eyebrow="Privacy"
      title="Privacy Policy"
      subtitle="How Riff Commerce collects, uses, and safeguards merchant and shopper information."
      lastUpdated="December 2026"
      sections={PRIVACY_SECTIONS}
      siblingLink={{
        label: "Terms of Service",
        href: "/terms",
        description:
          "Review the terms governing merchant storefronts, wholesale sync, and buyer orders.",
      }}
    />
  );
}
