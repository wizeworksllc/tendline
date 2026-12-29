import type { ReactNode } from "react";

/** A small icon and one short fact beside it: a time, a place, an amount. */
export function Fact({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <span className="flex items-start gap-2 text-sm text-secondary [&>svg]:mt-0.5 [&>svg]:size-4 [&>svg]:shrink-0">
      {icon}
      <span>{children}</span>
    </span>
  );
}
