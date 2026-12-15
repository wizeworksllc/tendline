import { sitePhotoWidths, type PublicSite, type SiteImage, type SiteImageSlot } from "@tendline/contracts";
import type { Lang } from "@tendline/i18n";

/** The photo the agency uploaded for a place on its website, or null. */
export const photoOf = (site: PublicSite, slot: SiteImageSlot) => site.website.images.find((i) => i.slot === slot) ?? null;

/** WEB-08: an agency photo at the width the screen needs, kept at upload. The agency described it in both languages. */
export function Photo({ image, lang, sizes, className, first }: { image: SiteImage; lang: Lang; sizes: string; className: string; first?: boolean }) {
  const width = image.width ?? 1200;
  return (
    <img
      src={image.src}
      srcSet={sitePhotoWidths(width).map((w) => `${image.src}${w === width ? "" : `?w=${w}`} ${w}w`).join(", ")}
      sizes={sizes}
      alt={image.alt?.[lang] ?? ""}
      width={width}
      height={image.height ?? 900}
      loading={first ? "eager" : "lazy"}
      fetchPriority={first ? "high" : undefined}
      decoding="async"
      className={`h-auto object-cover ${className}`}
    />
  );
}
