import type { Metadata } from "next";
import Link from "next/link";
import { BRAND_IMAGE_SLOTS, SITE_PHOTO_SLOTS, type LocalText, type SiteImageSlot } from "@tendline/contracts";
import { Definitions, Muted } from "@/components/definitions";
import { SettingsPage } from "@/components/settings/settings-page";
import { getBranding } from "@/lib/api";
import { getBrandingSettings } from "../branding/data";
import { getGeneral } from "../general/data";
import { getActiveStaff, getWebsite } from "./data";
import { EditWebsiteDialog } from "./dialogs";
import { ImageSlot } from "./images";
import { AddTeamMemberDialog, TeamMemberCard } from "./team";
import { HomeSections } from "./blocks";
import { OpenRoles } from "./roles";
import { ServiceZips } from "./zips";

export const metadata: Metadata = { title: "Website" };

const notSet = <Muted>Not set</Muted>;

/** Words in both languages, one under the other. */
const Both = ({ text }: { text: LocalText | null }) =>
  text ? (
    <span className="flex flex-col items-end gap-0.5 text-end">
      <span>{text.en}</span>
      <span lang="es" className="text-secondary">{text.es}</span>
    </span>
  ) : (
    notSet
  );

/** A value that is set on another page, with the link there. */
const From = ({ value, page, href }: { value: React.ReactNode; page: string; href: string }) => (
  <span className="flex flex-col items-end gap-0.5 text-end">
    <span>{value}</span>
    <Link href={href} className="text-sm">{`Change in ${page}`}</Link>
  </span>
);

/**
 * WEB-07: what the agency's website footer shows. The details only the footer
 * uses are edited here; the phones, address and Regional Centers are shown
 * with the page that sets them, so there is one place for each.
 */
export default async function WebsitePage() {
  const [website, general, branding, domains, people] = await Promise.all([getWebsite(), getGeneral(), getBranding(), getBrandingSettings(), getActiveStaff()]);
  const shown = new Set(website.team.map((m) => m.staffId));
  const candidates = people.filter((p) => !shown.has(p.id));
  const site = domains.domains.find((d) => d.kind === "website" && d.primary);
  const imageIn = (slot: SiteImageSlot) => website.images.find((i) => i.slot === slot) ?? null;
  const agencyName = branding?.displayName ?? "Agency";

  return (
    <SettingsPage
      title="Website"
      description={
        <>
          What your public website shows people before they call.
          {site && (
            <>
              {" "}
              <a href={`https://${site.host}/`} target="_blank" rel="noreferrer">Open {site.host}</a>
            </>
          )}
        </>
      }
    >
      <section aria-labelledby="brand-images" className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <h2 id="brand-images">Logo, icon and wordmark</h2>
          <p className="text-secondary">
            Upload what you have. The website picks the best one for each place, and falls back to your name when one is missing.
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {BRAND_IMAGE_SLOTS.map((slot) => (
            <ImageSlot key={slot} slot={slot} image={imageIn(slot)} agencyName={agencyName} />
          ))}
        </div>
      </section>

      <section aria-labelledby="site-photos" className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <h2 id="site-photos">Photos</h2>
          <p className="text-secondary">
            Use your own photos of your staff and your office. A photo of a client needs their written consent, because it can show that they get services.
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {SITE_PHOTO_SLOTS.map((slot) => (
            <ImageSlot key={slot} slot={slot} image={imageIn(slot)} agencyName={agencyName} />
          ))}
        </div>
      </section>

      <section aria-labelledby="home-sections" className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <h2 id="home-sections">Home page sections</h2>
          <p className="text-secondary">
            Turn sections on or off, put them in your order, and write your own words. The crisis line and the footer are always on the website.
          </p>
        </div>
        <HomeSections blocks={website.blocks} agencyName={agencyName} />
      </section>

      <section aria-labelledby="website-team" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h2 id="website-team">Team on the website</h2>
            <p className="text-secondary">
              The people families meet, with a portrait and a public title. Only active staff show. Ask each person before you show their photo and name.
            </p>
          </div>
          <AddTeamMemberDialog candidates={candidates} />
        </div>
        {website.team.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {website.team.map((m) => (
              <TeamMemberCard key={m.staffId} member={m} />
            ))}
          </div>
        ) : (
          <p>
            <span className="text-secondary">No one is shown yet. The website leaves the team section off until you add someone.</span>
          </p>
        )}
      </section>

      <section aria-labelledby="service-zips" className="flex flex-col gap-3">
        <ServiceZips zips={website.serviceZips} />
      </section>

      <section aria-labelledby="open-roles" className="flex flex-col gap-3">
        <OpenRoles roles={website.roles} />
      </section>

      <div className="grid gap-6 xl:grid-cols-2">
        <section aria-labelledby="footer-details" className="flex flex-col gap-3">
          <div className="flex min-h-10 items-center justify-between gap-3">
            <h2 id="footer-details">Footer</h2>
            <EditWebsiteDialog website={website} />
          </div>
          <Definitions
            rows={[
              ["Public email", website.publicEmail ?? notSet],
              ["Phone hours", <Both key="h" text={website.phoneHours} />],
              ["Tagline", <Both key="t" text={website.tagline} />],
              ["BCBA certificate number", website.bcbaCertificate ? <span className="font-mono">{website.bcbaCertificate}</span> : notSet],
            ]}
          />
          <p className="text-secondary">A detail that is not set is left off the website. Nothing shows empty.</p>
        </section>

        <section aria-labelledby="footer-elsewhere" className="flex flex-col gap-3">
          <div className="flex min-h-10 items-center">
            <h2 id="footer-elsewhere">Set on other pages</h2>
          </div>
          <Definitions
            rows={[
              [
                "Crisis line",
                <span key="c" className="flex flex-col items-end gap-0.5 text-end">
                  <span>{branding?.crisisLineNumber ?? notSet}</span>
                  <span className="text-sm text-secondary">Set by Tendline. Ask Tendline support to change it.</span>
                </span>,
              ],
              ["Intake phone", <From key="p" value={general.profile.mainPhone ?? notSet} page="General" href="/settings/general" />],
              ["Office address", <From key="a" value={general.profile.mailingAddress ?? notSet} page="General" href="/settings/general" />],
              ["Regional Centers and vendor numbers", <From key="r" value="Every active Regional Center" page="Regional Centers" href="/settings/regional-centers" />],
            ]}
          />
          <p className="text-secondary">
            The crisis line, the privacy policy, the nondiscrimination notice and the accessibility statement are always on the website. They cannot be turned off.
          </p>
        </section>
      </div>
    </SettingsPage>
  );
}
