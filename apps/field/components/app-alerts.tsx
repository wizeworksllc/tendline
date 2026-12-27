"use client";

import type { ComponentProps } from "react";
import Link from "next/link";
import { AppAlerts as Shared } from "@tendline/ui/alerts";

/** D-158: this app's alerts and toasts, with its own Link, which a server layout cannot pass. */
export function AppAlerts(props: Omit<ComponentProps<typeof Shared>, "link">) {
  return <Shared link={Link} {...props} />;
}
