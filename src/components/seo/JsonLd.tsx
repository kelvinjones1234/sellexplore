// src/components/seo/JsonLd.tsx
//
// Minimal Server Component rendering an XSS-safe `<script type="application/ld+json">`
// tag directly in initial HTML.

import { serializeJsonLd, type JsonLdInput } from "@/src/lib/seo/jsonld";

export interface JsonLdProps {
  data: JsonLdInput | readonly JsonLdInput[];
  id?: string;
}

export function JsonLd({ data, id }: JsonLdProps) {
  return (
    <script
      id={id}
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
    />
  );
}
