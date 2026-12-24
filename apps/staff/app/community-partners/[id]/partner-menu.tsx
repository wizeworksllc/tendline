"use client";

import type { ComponentProps } from "react";
import { useRouter } from "next/navigation";
import { PhotoMenu } from "@/components/photo-dialog";

/** D-146: a community partner's More: the photo, then the pages its header has no room for. */
export function PartnerMenu({ whose, links }: { whose: ComponentProps<typeof PhotoMenu>["whose"]; links: { label: string; href: string }[] }) {
  const router = useRouter();
  return <PhotoMenu whose={whose} items={links.map((l) => ({ label: l.label, onSelect: () => router.push(l.href) }))} />;
}
