import Link from "next/link";
import { Heading, Navbar } from "@wizeworks/silicaui-react";
import { ChevronLeft, PhoneCall } from "@tendline/ui/icons";
import { getBranding } from "@/lib/api";
import { telHref } from "@/lib/format";
import { words } from "@/lib/lang";
import { currentPerson } from "@/lib/session";

export { ARTICLE, PAGE, READING } from "@/lib/page";

/**
 * What this screen is. Under 1024 px, a sticky top bar with the agency's mark
 * (or a way back) and the other language; a long title wraps to two lines and
 * the whole of it is in its tooltip. From 1024 px the sidebar holds the mark,
 * so this is the page's own heading, with the crisis line and the other
 * language at its end: the crisis line is on every page there, one tap away.
 * A page with a way back puts it, the crisis line and the language on one row
 * and the heading under them, so a long plan or guide title gets the width.
 */
export async function TopBar({
  mark,
  back,
  title,
  language,
  className = "",
}: {
  mark?: React.ReactNode;
  back?: { href: string; label: string };
  title: React.ReactNode;
  language?: React.ReactNode;
  className?: string;
}) {
  const branding = await getBranding();
  const { t } = await words(await currentPerson());
  const crisis = branding?.crisisLineNumber;
  // The page panel is a flex column from 1024 px: shrink-0 keeps a two-line heading from being squeezed under the page.
  return (
    <Navbar
      data-app-bar
      className={`sticky top-0 z-20 min-h-15 shrink-0 gap-2.5 border-b border-base-300 bg-base-100 px-4 md:px-8 lg:static lg:min-h-0 lg:gap-x-6 lg:border-0 lg:bg-transparent lg:px-10 lg:pt-8 lg:pb-0 ${back ? "lg:flex-wrap lg:gap-y-1" : ""} ${className}`}
    >
      {back ? <BackLink href={back.href} label={back.label} /> : mark && <span className="lg:hidden">{mark}</span>}
      <Heading
        level={1}
        size={5}
        title={typeof title === "string" ? title : undefined}
        className={`line-clamp-2 min-w-0 flex-1 break-words lg:line-clamp-none lg:text-3xl ${back ? "lg:order-last lg:basis-full" : ""}`}
      >
        {title}
      </Heading>
      {(crisis || language) && (
        <span className="ms-auto flex shrink-0 items-center gap-x-6">
          {crisis && (
            <a href={telHref(crisis)} className="link link-hover hidden min-h-11 items-center gap-2 font-semibold text-primary lg:inline-flex">
              <PhoneCall aria-hidden className="size-4.5" />
              <CrisisLineText words={t.crisisLine} phone={crisis} />
            </a>
          )}
          {language}
        </span>
      )}
    </Navbar>
  );
}

/** "Crisis line (559) 555-0100", the number kept on one line when the words wrap. */
export function CrisisLineText({ words, phone }: { words: (phone: string) => string; phone: string }) {
  const [before = "", after = ""] = words(phone).split(phone);
  return (
    <span>
      {before}
      <span className="whitespace-nowrap">{phone}</span>
      {after}
    </span>
  );
}

/** The way back, a 44 px target. */
export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} aria-label={label} className="btn btn-ghost btn-square -ml-2.5 lg:-ml-3">
      <ChevronLeft aria-hidden />
    </Link>
  );
}

/** The switch to the other language, written in that language. Comes back to the same page. */
export function LanguageLink({ to, label, back }: { to: "en" | "es"; label: string; back: string }) {
  return (
    <a href={`/language?to=${to}&back=${encodeURIComponent(back)}`} lang={to} className="link link-hover inline-flex min-h-11 items-center text-sm font-semibold text-primary">
      {label}
    </a>
  );
}
