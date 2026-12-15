import { Heading } from "@wizeworks/silicaui-react";
import type { Metadata } from "next";
import Link from "next/link";
import { BRAND_IMAGE_SLOTS, SITE_PHOTO_SLOTS, type LocalText, type SiteImageSlot } from "@tendline/contracts";
import { Definitions, Muted } from "@/components/definitions";
import { SettingsPage } from "@/components/settings/settings-page";
import { getBranding } from "@/lib/api";
import { getWords } from "@/lib/lang";
import { getBrandingSettings } from "../branding/data";
import { getGeneral } from "../general/data";
import { getActiveStaff, getWebsite } from "./data";
import { EditWebsiteDialog } from "./dialogs";
import { ImageSlot } from "./images";
import { AddTeamMemberDialog, TeamMemberCard } from "./team";
import { HomeSections } from "./blocks";
import { OpenRoles } from "./roles";
import { WebsiteServices } from "./services";
import { AboutPage } from "./about";
import { WebsiteTestimonials } from "./testimonials";
import { ServiceZips } from "./zips";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.shared.settingsNav.pages.website.label };
}

/** Words in both languages, one under the other. */
const Both = ({ text, notSet }: { text: LocalText | null; notSet: React.ReactNode }) =>
  text ? (
    <span className="flex flex-col items-end gap-0.5 text-end">
      <span lang="en">{text.en}</span>
      <span lang="es" className="text-secondary">{text.es}</span>
    </span>
  ) : (
    notSet
  );

/** A value that is set on another page, with the link there. */
const From = ({ value, link, href }: { value: React.ReactNode; link: string; href: string }) => (
  <span className="flex flex-col items-end gap-0.5 text-end">
    <span>{value}</span>
    <Link href={href} className="text-sm">{link}</Link>
  </span>
);

/**
 * WEB-07: what the agency's website footer shows. The details only the footer
 * uses are edited here; the phones, address and Regional Centers are shown
 * with the page that sets them, so there is one place for each.
 */
export default async function WebsitePage() {
  const [website, general, branding, domains, people, { t }] = await Promise.all([
    getWebsite(),
    getGeneral(),
    getBranding(),
    getBrandingSettings(),
    getActiveStaff(),
    getWords(),
  ]);
  const w = t.settings.website;
  const pages = t.shared.settingsNav.pages;
  const notSet = <Muted>{t.settings.notSet}</Muted>;
  const shown = new Set(website.team.map((m) => m.staffId));
  const candidates = people.filter((p) => !shown.has(p.id));
  const site = domains.domains.find((d) => d.kind === "website" && d.primary);
  const imageIn = (slot: SiteImageSlot) => website.images.find((i) => i.slot === slot) ?? null;
  const agencyName = branding?.displayName ?? w.agency;

  return (
    <SettingsPage
      title={pages.website.label}
      description={
        <>
          {w.lede}
          {site && (
            <>
              {" "}
              <a href={`https://${site.host}/`} target="_blank" rel="noreferrer">{w.open(site.host)}</a>
            </>
          )}
        </>
      }
    >
      <section aria-labelledby="brand-images" className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <Heading level={2} size={5} id="brand-images">{w.brandImages}</Heading>
          <p className="text-secondary">{w.brandImagesText}</p>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {BRAND_IMAGE_SLOTS.map((slot) => (
            <ImageSlot key={slot} slot={slot} image={imageIn(slot)} agencyName={agencyName} />
          ))}
        </div>
      </section>

      <section aria-labelledby="site-photos" className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <Heading level={2} size={5} id="site-photos">{w.photos}</Heading>
          <p className="text-secondary">{w.photosText}</p>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {SITE_PHOTO_SLOTS.map((slot) => (
            <ImageSlot key={slot} slot={slot} image={imageIn(slot)} agencyName={agencyName} />
          ))}
        </div>
      </section>

      <section aria-labelledby="home-sections" className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <Heading level={2} size={5} id="home-sections">{w.sections}</Heading>
          <p className="text-secondary">{w.sectionsText}</p>
        </div>
        <HomeSections blocks={website.blocks} agencyName={agencyName} />
      </section>

      <section aria-labelledby="website-services" className="flex flex-col gap-3">
        <WebsiteServices services={website.services} />
      </section>

      <section aria-labelledby="about-page" className="flex flex-col gap-3">
        <AboutPage about={website.about} />
      </section>

      <section aria-labelledby="website-testimonials" className="flex flex-col gap-3">
        <WebsiteTestimonials testimonials={website.testimonials} />
      </section>

      <section aria-labelledby="website-team" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-col gap-1">
            <Heading level={2} size={5} id="website-team">{w.team}</Heading>
            <p className="text-secondary">{w.teamText}</p>
          </div>
          <AddTeamMemberDialog candidates={candidates} />
        </div>
        {website.team.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {website.team.map((m) => (
              <TeamMemberCard key={m.staffId} member={m} />
            ))}
          </div>
        ) : (
          <p>
            <span className="text-secondary">{w.noTeam}</span>
          </p>
        )}
      </section>

      <section aria-labelledby="service-zips" className="flex flex-col gap-3">
        <ServiceZips zips={website.serviceZips} />
      </section>

      <section aria-labelledby="open-roles" className="flex flex-col gap-3">
        <OpenRoles roles={website.roles} />
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <section aria-labelledby="footer-details" className="flex flex-col gap-3">
          <div className="flex min-h-10 items-center justify-between gap-3">
            <Heading level={2} size={5} id="footer-details">{w.footer}</Heading>
            <EditWebsiteDialog website={website} />
          </div>
          <Definitions
            rows={[
              [w.publicEmail, website.publicEmail ?? notSet],
              [w.phoneHours, <Both key="h" text={website.phoneHours} notSet={notSet} />],
              [w.tagline, <Both key="t" text={website.tagline} notSet={notSet} />],
              [w.bcbaCertificate, website.bcbaCertificate ? <span className="font-mono">{website.bcbaCertificate}</span> : notSet],
            ]}
          />
          <p className="text-secondary">{w.leftOff}</p>
        </section>

        <section aria-labelledby="footer-elsewhere" className="flex flex-col gap-3">
          <div className="flex min-h-10 items-center">
            <Heading level={2} size={5} id="footer-elsewhere">{w.elsewhere}</Heading>
          </div>
          <Definitions
            rows={[
              [
                w.crisisLine,
                <span key="c" className="flex flex-col items-end gap-0.5 text-end">
                  <span>{branding?.crisisLineNumber ?? notSet}</span>
                  <span className="text-sm text-secondary">{w.crisisLineSet}</span>
                </span>,
              ],
              [w.intakePhone, <From key="p" value={general.profile.mainPhone ?? notSet} link={w.changeIn(pages.general.label)} href="/settings/general" />],
              [w.officeAddress, <From key="a" value={general.profile.mailingAddress ?? notSet} link={w.changeIn(pages.general.label)} href="/settings/general" />],
              [w.centers, <From key="r" value={w.everyCenter} link={w.changeIn(pages["regional-centers"].label)} href="/settings/regional-centers" />],
            ]}
          />
          <p className="text-secondary">{w.alwaysOn}</p>
        </section>
      </div>
    </SettingsPage>
  );
}
