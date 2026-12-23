import type { ReactNode } from "react";
import { Card, CardBody, Heading } from "@wizeworks/silicaui-react";
import { SIGN_IN_LOGO_HEIGHT, sitePhotoWidths, type Branding } from "@tendline/contracts";
import { authWords, type AuthApp, type Lang } from "@tendline/i18n";
import { AgencyLockup } from "../agency-mark/agency-mark";

/** On a phone a taller logo would push the form under the keyboard. */
const PHONE_LOGO_MAX = 64;

/** A link on the coloured panel: the panel's own text colour, underlined so it reads as a link. */
const PANEL_LINK = "link font-semibold text-current";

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
 * The frame every signed-out page shares (PLAT-01, D-60). The agency's logo
 * sits centred above the form at every width, at the height it set on
 * Settings: Branding: a logo can be any shape, and there it has room. From
 * 1024 px a panel in the agency's colour sits beside the form, holding what
 * the app is for, the line and photo the agency chose under it, and how to
 * get help, as one group in the middle.
 * Its text colour is always one that reads on that colour (tenantCss). Under
 * 1024 px the panel is not shown, and one help line sits under the form: the
 * description is left off there, so the form stays at the top of a phone.
 * The portal passes its own help (`aside`: the crisis line, PORTAL-01). With
 * nothing to hold (Tendline's console: no help, no line, no photo) there is no
 * panel, and the form stands alone in the middle.
 */
export function AuthFrame({
  branding,
  lang,
  app,
  wide = false,
  below,
  aside,
  help = true,
  phoneApp,
  languageBack,
  credit = true,
  children,
}: {
  branding: Branding;
  lang: Lang;
  /** The app this page belongs to: the panel opens by saying what it is for. None on Tendline's console. */
  app?: AuthApp;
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
  /** The "Powered by Tendline" line. Off on Tendline's own console, where the mark is already Tendline's. */
  credit?: boolean;
  children: ReactNode;
}) {
  const t = authWords(lang);
  const other: Lang = lang === "en" ? "es" : "en";
  const { logoHeight, line, photo } = branding.signIn;
  const logo = logoHeight ?? SIGN_IN_LOGO_HEIGHT.standard;
  const helpOnPhone = help && !aside;
  const hasPanel = Boolean(app || line || photo || aside || help || phoneApp);
  const columns = !hasPanel ? "" : wide ? "lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]" : "lg:grid-cols-2";
  return (
    <div className={`grid min-h-dvh bg-base-200 ${columns}`}>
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
        <div className={`flex w-full flex-col gap-page ${wide ? "max-w-xl" : "max-w-sm"}`}>
          <div className="flex justify-center sm:hidden">
            <AgencyLockup branding={branding} size="lg" height={Math.min(logo, PHONE_LOGO_MAX)} />
          </div>
          <div className="hidden justify-center sm:flex">
            <AgencyLockup branding={branding} size="lg" height={logo} />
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

      {hasPanel && (
        <aside aria-label={branding.displayName} className="hidden flex-col justify-center bg-primary p-12 text-primary-content lg:flex xl:p-16">
          <div className="flex max-w-xl flex-col gap-10">
            {(app || line) && (
              <div className="flex max-w-prose flex-col gap-3">
                {app && (
                  <>
                    <Heading level={2} size={3} className="text-current text-balance">{t.aboutTitle(app, branding.displayName)}</Heading>
                    <p className="text-lg">{t.aboutBody[app]}</p>
                  </>
                )}
                {line && <p className={app ? "text-lg font-semibold" : "text-2xl font-semibold text-balance xl:text-3xl"} lang={lang}>{line[lang]}</p>}
              </div>
            )}
            {photo && (
              <img
                src={photo.src}
                srcSet={sitePhotoWidths(photo.width).map((w) => `${photo.src}${w === photo.width ? "" : `?w=${w}`} ${w}w`).join(", ")}
                sizes="(min-width: 1024px) 40vw, 1px"
                alt={photo.alt[lang]}
                width={photo.width}
                height={photo.height}
                loading="lazy"
                className="aspect-[4/3] max-h-[45vh] w-full rounded-box object-cover"
              />
            )}
            {(aside || help || phoneApp) && (
              <div className="flex max-w-prose flex-col gap-page">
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
          </div>
        </aside>
      )}
    </div>
  );
}
