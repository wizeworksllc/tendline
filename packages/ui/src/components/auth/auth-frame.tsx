import type { ReactNode } from "react";
import { Card, CardBody, Heading } from "@wizeworks/silicaui-react";
import { contrastRatio, ON_PRIMARY_TEXT, sitePhotoWidths, type Branding } from "@tendline/contracts";
import { authWords, type Lang } from "@tendline/i18n";
import { TENDLINE_COLORS } from "../../index";
import { AgencyLockup } from "../agency-mark/agency-mark";

/** PLAT-01 (D-60): a phone shows the logo above the form; past this height it would push the form down. */
const PHONE_LOGO_MAX = 64;
/** The panel's logo when the agency set no height: larger than the form's, so the panel reads as the agency's. */
const PANEL_LOGO = 56;

/** A link on the coloured panel: the panel's own text colour, underlined so it reads as a link. */
const PANEL_LINK = "link font-semibold text-current";

/**
 * True when text on the agency's primary colour is light, so the colour is
 * dark and the panel shows the logo drawn for dark backgrounds.
 */
function darkPrimary(branding: Branding): boolean {
  const content = branding.theme.tokens?.["--color-primary-content"] ?? TENDLINE_COLORS["primary-content"];
  const [white, black] = ON_PRIMARY_TEXT;
  return (contrastRatio(content, black) ?? 0) > (contrastRatio(content, white) ?? 0);
}

/** How to reach the office: its phone and email from Settings: Branding, as links. Null when it set neither. */
function OfficeLinks({ branding, className }: { branding: Branding; className: string }) {
  const { supportPhone: phone, supportEmail: email } = branding;
  if (!phone && !email) return null;
  return (
    <span className="flex flex-wrap gap-x-4 gap-y-1">
      {phone && <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} className={`${className} inline-flex min-h-11 items-center`}>{phone}</a>}
      {email && <a href={`mailto:${email}`} className={`${className} inline-flex min-h-11 items-center break-all`}>{email}</a>}
    </span>
  );
}

/**
 * The frame every signed-out page shares (PLAT-01, D-60). From 1024 px, two
 * halves: the form, and a panel in the agency's colour with its logo at the
 * height it set, the line and photo it chose on Settings: Branding, and how to
 * get help. Under 1024 px the panel is not shown: the logo sits above the form
 * and one help line under it, so the keyboard never covers the first field.
 * The portal passes its own help (`aside`: the crisis line, PORTAL-01); the
 * console shows Tendline's brand on Graphite and no help.
 */
export function AuthFrame({
  branding,
  lang,
  wide = false,
  below,
  aside,
  help = true,
  phoneApp,
  languageBack,
  panel = "primary",
  credit = true,
  children,
}: {
  branding: Branding;
  lang: Lang;
  /** Two-step setup needs room for the QR code beside its instructions. */
  wide?: boolean;
  /** A line under the card, such as "Sign out". */
  below?: ReactNode;
  /** The panel's help in place of "Can't sign in?", for an app with no password (the portal). */
  aside?: ReactNode;
  /** False where nobody calls an office for help: Tendline's own console. */
  help?: boolean;
  /** The consultant app's address, on the staff app's pages only: "On your phone?". */
  phoneApp?: string | null | undefined;
  /** The path to come back to after the language switch. Without it there is no switch (the console is English only). */
  languageBack?: string | undefined;
  /** The panel's colour: the agency's primary, or Graphite for Tendline's console. */
  panel?: "primary" | "neutral";
  /** The "Powered by Tendline" line. Off on Tendline's own console, where the mark is already Tendline's. */
  credit?: boolean;
  children: ReactNode;
}) {
  const t = authWords(lang);
  const other: Lang = lang === "en" ? "es" : "en";
  const { logoHeight, line, photo } = branding.signIn;
  const dark = panel === "neutral" || darkPrimary(branding);
  const helpOnPhone = help && !aside;
  return (
    <div className={`grid min-h-dvh bg-base-200 ${wide ? "lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]" : "lg:grid-cols-2"}`}>
      <main className="relative flex flex-col items-center px-4 pt-16 pb-10 sm:justify-center sm:py-16">
        {languageBack && (
          <a
            href={`/language?to=${other}&back=${encodeURIComponent(languageBack)}`}
            lang={other}
            hrefLang={other}
            className="link link-hover absolute top-3 right-4 inline-flex min-h-11 items-center text-sm font-semibold text-primary"
          >
            {t.otherLanguage}
          </a>
        )}
        <div className={`flex w-full flex-col gap-6 ${wide ? "max-w-xl" : "max-w-sm"}`}>
          <div className="flex justify-center lg:hidden">
            <AgencyLockup branding={branding} height={logoHeight ? Math.min(logoHeight, PHONE_LOGO_MAX) : null} />
          </div>
          <Card>
            <CardBody className="gap-5 p-6 sm:p-8">{children}</CardBody>
          </Card>
          {below && <div className="text-center text-sm">{below}</div>}
          {helpOnPhone && (
            <div className="flex flex-col items-center gap-1 text-center text-sm lg:hidden">
              <span className="font-semibold">{t.helpTitle}</span>
              <span className="text-secondary">{t.helpBody}</span>
              <OfficeLinks branding={branding} className="link link-primary font-semibold" />
            </div>
          )}
          {/* The credit always uses Tendline's own artwork (navigation.md §12). */}
          {credit && (
            <p className="flex items-center justify-center gap-1.5 text-xs text-secondary">
              {t.poweredBy}
              <img src="/brand/tendline-horizontal.svg" alt="Tendline" width={78} height={14} />
            </p>
          )}
        </div>
      </main>

      <aside
        aria-label={branding.displayName}
        className={`hidden flex-col gap-10 p-12 lg:flex xl:p-16 ${panel === "neutral" ? "bg-neutral text-neutral-content" : "bg-primary text-primary-content"}`}
      >
        <AgencyLockup branding={branding} tone={dark ? "dark" : "light"} size="lg" height={logoHeight ?? PANEL_LOGO} />
        {line && <p className="max-w-prose text-2xl font-semibold text-balance xl:text-3xl" lang={lang}>{line[lang]}</p>}
        {photo && (
          <img
            src={photo.src}
            srcSet={sitePhotoWidths(photo.width).map((w) => `${photo.src}${w === photo.width ? "" : `?w=${w}`} ${w}w`).join(", ")}
            sizes="(min-width: 1024px) 40vw, 1px"
            alt={photo.alt[lang]}
            width={photo.width}
            height={photo.height}
            loading="lazy"
            className="aspect-[4/3] max-h-[45vh] w-full max-w-xl rounded-box object-cover"
          />
        )}
        {(aside || help || phoneApp) && (
          <div className="mt-auto flex max-w-prose flex-col gap-6">
            {aside ?? (help && (
              <div className="flex flex-col gap-1.5">
                <Heading level={2} size={6} className="text-current">{t.helpTitle}</Heading>
                <p>{t.helpBody}</p>
                <OfficeLinks branding={branding} className={PANEL_LINK} />
              </div>
            ))}
            {phoneApp && (
              <div className="flex flex-col gap-1.5">
                <Heading level={2} size={6} className="text-current">{t.phoneTitle}</Heading>
                <p>{t.phoneBody}</p>
                <a href={phoneApp} className={`${PANEL_LINK} inline-flex min-h-11 items-center`}>{t.phoneLink}</a>
              </div>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}
