import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Heading } from "@wizeworks/silicaui-react";
import { authWords } from "@tendline/i18n";
import { AuthFrame } from "@tendline/ui/auth";
import { getBranding } from "@/lib/api";
import { EnterSupport } from "./enter";

export const metadata: Metadata = { title: "Support access", robots: { index: false } };

/** TEN-10, D-32: where the console's "Open the agency" link lands, and where support goes after leaving. */
export default async function SupportPage({ searchParams }: { searchParams: Promise<{ left?: string }> }) {
  const { left } = await searchParams;
  const branding = await getBranding();
  if (!branding) notFound();
  return (
    <AuthFrame branding={branding} poweredBy={authWords("en").poweredBy}>
      {left === "1" ? (
        <div className="flex flex-col gap-1.5">
          <Heading level={1} size={4}>You left {branding.displayName}</Heading>
          <p className="text-sm text-secondary">
            Your support access from this browser has ended. To come back while the grant runs, open the agency again from the console.
          </p>
        </div>
      ) : (
        <EnterSupport agency={branding.displayName} />
      )}
    </AuthFrame>
  );
}
