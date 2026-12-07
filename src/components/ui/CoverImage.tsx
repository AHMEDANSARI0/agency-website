import React from "react";
import Image from "next/image";

interface CoverImageProps {
  src: string;
  alt: string;
  sizes: string;
  className?: string;
  priority?: boolean;
}

/**
 * Fills its (relative, sized) parent. Same-site images go through next/image
 * (AVIF/WebP + responsive widths); remote/uploaded URLs load lazily as-is.
 */
export function CoverImage({ src, alt, sizes, className = "object-cover", priority }: CoverImageProps) {
  if (src.startsWith("/images/")) {
    return <Image src={src} alt={alt} fill sizes={sizes} className={className} priority={priority} />;
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      className={`absolute inset-0 h-full w-full ${className}`}
    />
  );
}
