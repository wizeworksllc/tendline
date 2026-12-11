import type { Branding } from "@tendline/contracts";
import { initials } from "../../initials";

/** The agency's logo, or its initials on its primary colour until it sends one. */
export function AgencyMark({ branding, size = "md" }: { branding: Branding; size?: "sm" | "md" }) {
  if (branding.logoLight) {
    return <img src={branding.logoLight} alt="" className={size === "sm" ? "h-8 w-auto" : "h-9 w-auto"} />;
  }
  return (
    <span
      aria-hidden
      className={`grid shrink-0 place-items-center rounded-lg bg-primary font-bold text-primary-content ${size === "sm" ? "size-8 text-xs" : "size-9 text-sm"}`}
    >
      {initials(branding.shortName, branding.displayName)}
    </span>
  );
}
