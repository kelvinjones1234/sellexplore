"use client";

import { useState } from "react";
import {
  DEFAULT_TEMPLATE_THUMBNAIL,
  isDefaultTemplateThumbnail,
  resolveTemplateThumbnail,
} from "@/src/lib/template-thumbnail";

interface TemplateThumbnailImageProps {
  src: string | null | undefined;
  alt: string;
  loading?: "eager" | "lazy";
  fit?: "cover" | "contain";
  className?: string;
  logoPaddingClassName?: string;
  logoBgClassName?: string;
}

export function TemplateThumbnailImage({
  src,
  alt,
  loading,
  fit = "cover",
  className = "",
  logoPaddingClassName = "p-4",
  logoBgClassName = "bg-[var(--dash-brand-soft)]/55",
}: TemplateThumbnailImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  const resolvedSrc = resolveTemplateThumbnail(src);
  const showDefaultLogo =
    isDefaultTemplateThumbnail(resolvedSrc) || failedSrc === resolvedSrc;
  const fitClassName =
    fit === "contain"
      ? "object-contain object-center"
      : "object-cover object-top";

  if (showDefaultLogo) {
    return (
      <span
        className={`w-full h-full flex items-center justify-center ${logoBgClassName} ${logoPaddingClassName}`}
      >
        <img
          src={DEFAULT_TEMPLATE_THUMBNAIL}
          alt={alt}
          loading={loading}
          className={`max-w-full max-h-full w-auto h-auto aspect-[405/310] object-contain select-none ${className}`.trim()}
        />
      </span>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      loading={loading}
      onError={() => setFailedSrc(resolvedSrc)}
      className={`w-full h-full ${fitClassName} ${className}`.trim()}
    />
  );
}

export default TemplateThumbnailImage;
