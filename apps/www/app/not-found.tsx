import type { Metadata } from "next";
import Link from "next/link";
import { Band } from "@/components/band";
import { PageHero } from "@/components/page-hero";
import { navPages } from "@/lib/pages";

export const metadata: Metadata = { title: "Page not found", robots: { index: false } };

export default function NotFound() {
  return (
    <>
      <PageHero h1="This page isn’t here" lead="The address may be mistyped, or the page has moved. These are the main pages." />
      <Band tone="white">
        <ul className="flex flex-wrap gap-3">
          {navPages.map((p) => <li key={p.path}><Link href={p.path} className="btn">{p.label}</Link></li>)}
        </ul>
      </Band>
    </>
  );
}
