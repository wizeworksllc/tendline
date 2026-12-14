import type { Branding, SiteImage, SiteImageSlot } from "@tendline/contracts";
import { initials } from "@tendline/ui";

/**
 * WEB-08: the agency's mark and name, from the best images it has for where
 * they sit. On a light background: the logo; else the icon with the wordmark;
 * else the icon with the name in text. On the dark footer the same, from the
 * images drawn for dark backgrounds, since a dark logo vanishes there. With no
 * icon, the initials on the agency's main color stand in. Images Tendline set
 * for the agency come after the agency's own uploads.
 */
export function AgencyLockup({
  branding,
  images,
  tone,
  size = "md",
}: {
  branding: Branding;
  images: SiteImage[];
  tone: "light" | "dark";
  size?: "md" | "lg";
}) {
  const src = (slot: SiteImageSlot) => images.find((i) => i.slot === slot)?.src ?? null;
  const name = branding.displayName;
  const logo = tone === "dark" ? (src("logo_dark") ?? branding.logoDark) : (src("logo") ?? branding.logoLight);
  if (logo) {
    return <img src={logo} alt={name} className={`w-auto max-w-[min(16rem,60vw)] object-contain object-left ${size === "lg" ? "h-12" : "h-10"}`} />;
  }

  const icon = src("icon") ?? branding.mark;
  const wordmark = tone === "dark" ? src("wordmark_dark") : src("wordmark");
  const box = size === "lg" ? "size-11" : "size-9";
  return (
    <span className="flex max-w-full min-w-0 items-center gap-2.5">
      {icon ? (
        <img src={icon} alt="" className={`${box} shrink-0 rounded-lg object-contain`} />
      ) : (
        <span aria-hidden className={`grid ${box} shrink-0 place-items-center rounded-lg bg-primary text-sm font-bold text-primary-content`}>
          {initials(branding.shortName, name)}
        </span>
      )}
      {wordmark ? (
        <img src={wordmark} alt={name} className={`w-auto max-w-[min(13rem,50vw)] object-contain object-left ${size === "lg" ? "h-8" : "h-7"}`} />
      ) : (
        // The header keeps one line; the footer has room, so a long name wraps there.
        <span className={`font-semibold ${size === "lg" ? "text-xl text-balance" : "truncate text-lg"}`}>{name}</span>
      )}
    </span>
  );
}
