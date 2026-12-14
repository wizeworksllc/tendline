import type { Branding } from "@tendline/contracts";
import { initials } from "../../initials";

const BOX = { sm: "size-8 text-xs", md: "size-9 text-sm", lg: "size-11 text-sm" } as const;

/** The agency's initials on its main color: what stands in until it uploads an icon. */
function Initials({ branding, size }: { branding: Branding; size: keyof typeof BOX }) {
  return (
    <span aria-hidden className={`grid shrink-0 place-items-center rounded-lg bg-primary font-bold text-primary-content ${BOX[size]}`}>
      {initials(branding.shortName, branding.displayName)}
    </span>
  );
}

/**
 * TEN-03, WEB-08: the agency's mark alone, for a small place such as a phone's
 * top bar. Its icon; else its logo; else its initials on its main color. It
 * carries no name: say the name beside it, or use AgencyLockup.
 */
export function AgencyMark({ branding, size = "md" }: { branding: Branding; size?: "sm" | "md" }) {
  if (branding.mark) return <img src={branding.mark} alt="" className={`${BOX[size]} shrink-0 rounded-lg object-contain`} />;
  if (branding.logoLight) {
    return <img src={branding.logoLight} alt="" className={`w-auto max-w-32 object-contain object-left ${size === "sm" ? "h-8" : "h-9"}`} />;
  }
  return <Initials branding={branding} size={size} />;
}

/**
 * TEN-03, WEB-08: the agency's mark and name, from the best images it has for
 * where they sit. On a light background: the logo; else the icon with the
 * wordmark; else the icon with the name in text. On a dark background the
 * same, from the images drawn for dark backgrounds, since a dark logo vanishes
 * there. With no icon, the initials on the agency's main color stand in.
 */
export function AgencyLockup({
  branding,
  tone = "light",
  size = "md",
  height,
}: {
  branding: Branding;
  tone?: "light" | "dark";
  size?: "sm" | "md" | "lg";
  /** PLAT-01 (D-60): the logo's height in pixels, as the agency set it for the sign-in pages. The width follows. */
  height?: number | null | undefined;
}) {
  const name = branding.displayName;
  const logo = tone === "dark" ? branding.logoDark : branding.logoLight;
  if (logo && height) {
    // The agency's own height is data, so it is set inline; a wide logo still never runs past its column.
    return <img src={logo} alt={name} style={{ height }} className="w-auto max-w-full object-contain object-left" />;
  }
  if (logo) {
    const h = { sm: "h-8", md: "h-10", lg: "h-12" }[size];
    return <img src={logo} alt={name} className={`w-auto max-w-[min(16rem,60vw)] object-contain object-left ${h}`} />;
  }

  const wordmark = tone === "dark" ? branding.wordmarkDark : branding.wordmarkLight;
  return (
    <span className="flex max-w-full min-w-0 items-center gap-2.5">
      {branding.mark ? (
        <img src={branding.mark} alt="" className={`${BOX[size]} shrink-0 rounded-lg object-contain`} />
      ) : (
        <Initials branding={branding} size={size} />
      )}
      {wordmark ? (
        <img src={wordmark} alt={name} className={`w-auto max-w-[min(13rem,50vw)] object-contain object-left ${{ sm: "h-6", md: "h-7", lg: "h-8" }[size]}`} />
      ) : (
        // One line where room is short; the large size has room, so a long name wraps there.
        <span className={`font-semibold ${{ sm: "truncate", md: "truncate text-lg", lg: "text-xl text-balance" }[size]}`}>{name}</span>
      )}
    </span>
  );
}
