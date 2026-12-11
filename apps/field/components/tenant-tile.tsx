import { Avatar } from "@wizeworks/silicaui-react";
import type { Branding } from "@tendline/contracts";

/** The agency's mark, or its initials on the primary colour. */
export function TenantTile({ branding }: { branding: Branding }) {
  const name = branding.shortName ?? branding.displayName;
  if (branding.mark) return <Avatar size="sm" shape="rounded" src={branding.mark} alt={name} />;
  const initials = name
    .split(/[\s&]+/)
    .filter(Boolean)
    .map((w) => w[0]!.toUpperCase())
    .join("")
    .slice(0, 2);
  return (
    <Avatar size="sm" shape="rounded" color="primary" aria-label={name}>
      {initials}
    </Avatar>
  );
}
