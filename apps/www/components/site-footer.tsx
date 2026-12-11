import Link from "next/link";
import { footerPages, navPages } from "@/lib/pages";
import { site } from "@/lib/site";
import { Width } from "@/components/band";

/** The dark footer: every page, the walkthrough address and who publishes the site. */
export function SiteFooter() {
  const links = [...navPages.filter((p) => p.path !== "/"), ...footerPages];
  return (
    <footer data-theme="tendline-graphite" className="bg-base-200 py-12 text-base-content">
      <Width className="flex flex-col gap-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
          <div className="flex max-w-sm flex-col gap-3">
            <img src="/brand/tendline-horizontal-reversed.svg" alt="Tendline" width={132} height={28} className="h-7 w-auto self-start" />
            <p className="text-secondary">Visits, crisis calls and billing for California Regional Center vendors.</p>
            <a href={`mailto:${site.contactEmail}`} className="link link-hover self-start">{site.contactEmail}</a>
          </div>
          <nav aria-label="Footer">
            <ul className="grid grid-cols-2 gap-x-10 gap-y-2 sm:grid-cols-3">
              {links.map((p) => (
                <li key={p.path}><Link href={p.path} className="link link-hover">{p.label}</Link></li>
              ))}
            </ul>
          </nav>
        </div>
        <p className="text-sm text-secondary">{"\u00a9"} {site.updated.slice(0, 4)} {site.publisher}. Tendline is software for agencies; it does not provide clinical services.</p>
      </Width>
    </footer>
  );
}
