import Image from "next/image";
import type { Photo as PhotoData } from "@/lib/photos";

/**
 * MKT-02: a photograph of the work. `sizes` says how wide it is drawn, so the
 * phone downloads a phone-sized file. `priority` only for the first photo on a
 * page (it is the largest thing in view, so it decides Largest Contentful Paint).
 */
export function Photo({ photo, sizes, priority = false, rounded = true, className = "" }: {
  photo: PhotoData;
  sizes: string;
  priority?: boolean;
  /** false for a photo that fills a whole band edge to edge. */
  rounded?: boolean;
  className?: string;
}) {
  return (
    <Image
      src={photo.image}
      alt={photo.alt}
      sizes={sizes}
      priority={priority}
      placeholder="blur"
      className={`h-full w-full object-cover ${rounded ? "rounded-box" : ""} ${className}`}
    />
  );
}
