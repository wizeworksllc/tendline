import { Card, CardBody, CardTitle, List, ListColGrow, ListRow } from "@wizeworks/silicaui-react";
import { Download } from "@tendline/ui/icons";
import { Band, BandHead, Points, Ruled } from "@/components/band";
import { ContactBand } from "@/components/contact-band";
import { AgencyPreview, SHOWCASES } from "@/components/frames";
import { JsonLd } from "@/components/json-ld";
import { PageHero } from "@/components/page-hero";
import { Photo } from "@/components/photo";
import { forAgenciesContent as c } from "@/content/for-agencies";
import { forAgencies } from "@/lib/pages";
import { photos } from "@/lib/photos";
import { pageGraph, pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata(forAgencies);

const s = c.sections;
const audiencePhotos = [photos.workingOnALaptop, photos.helpingABoyDraw, photos.drivingInTheRain];

/** What a full export holds, as the Owner's export screen lists it (PLAT-06). */
const exportParts = [
  { title: "Clients and authorizations", detail: "CSV" },
  { title: "Visits, notes and signatures", detail: "CSV and PDF" },
  { title: "Plans, every version", detail: "PDF" },
  { title: "Documents", detail: "Original files" },
  { title: "Billing worksheets and payroll", detail: "CSV" },
  { title: "Audit log", detail: "CSV" },
];

/** MKT-01: white-label, settings, roles, data ownership and who Tendline is for. */
export default function ForAgenciesPage() {
  return (
    <>
      <JsonLd data={pageGraph(forAgencies)} />
      <PageHero h1={c.h1} lead={c.lead} photo={photos.familyPlayingAtHome} />

      <Band tone="white" label="brand-heading">
        <div className="flex flex-col gap-10">
          <BandHead id="brand-heading" heading={s.brand.heading} intro={s.brand.intro} />
          <div className="flex flex-wrap gap-4">
            {SHOWCASES.map((a) => <AgencyPreview key={a.theme} agency={a} />)}
          </div>
        </div>
      </Band>

      <Band label="settings-heading">
        <div className="flex flex-col gap-10">
          <BandHead id="settings-heading" heading={s.settings.heading} intro={s.settings.intro} />
          <Ruled items={s.settings.items} />
        </div>
      </Band>

      <Band tone="white" label="roles-heading">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1fr_1.2fr] lg:gap-14">
          <div className="flex flex-col gap-6">
            <BandHead id="roles-heading" heading={s.roles.heading} intro={s.roles.intro} />
            <div className="hidden aspect-[3/2] overflow-hidden rounded-box lg:block">
              <Photo photo={photos.caregiverAndResident} sizes="480px" />
            </div>
          </div>
          <List className="rounded-box bg-base-200">
            {s.roles.items.map((r) => (
              <ListRow key={r.title} className="items-baseline">
                <span className="w-40 shrink-0 font-semibold">{r.title}</span>
                <ListColGrow className="text-secondary">{r.text}</ListColGrow>
              </ListRow>
            ))}
          </List>
        </div>
      </Band>

      <Band tone="graphite" label="data-heading">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-2 lg:gap-14">
          <div className="flex flex-col gap-6">
            <BandHead id="data-heading" heading={s.data.heading} intro={s.data.intro} />
            <Points points={s.data.points} />
          </div>
          <div data-theme="tendline">
            <Card className="bg-base-100">
              <CardBody className="gap-3">
                <div className="flex items-center justify-between gap-3">
                  <CardTitle>Full export</CardTitle>
                  <span className="btn btn-sm"><Download aria-hidden />Download</span>
                </div>
                <List>
                  {exportParts.map((p) => (
                    <ListRow key={p.title}>
                      <ListColGrow>{p.title}</ListColGrow>
                      <span className="font-mono text-sm text-secondary">{p.detail}</span>
                    </ListRow>
                  ))}
                </List>
                <span className="text-sm text-secondary">{s.data.note}</span>
              </CardBody>
            </Card>
          </div>
        </div>
      </Band>

      <Band label="audience-heading">
        <div className="flex flex-col gap-10">
          <BandHead id="audience-heading" heading={s.audience.heading} />
          <ul className="grid grid-cols-1 gap-8 md:grid-cols-3">
            {s.audience.items.map((item, i) => (
              <li key={item.title} className="flex flex-col gap-3">
                {audiencePhotos[i] && (
                  <div className="aspect-[3/2] overflow-hidden rounded-box">
                    <Photo photo={audiencePhotos[i]} sizes="(min-width: 768px) 33vw, 100vw" />
                  </div>
                )}
                <span className="font-semibold">{item.title}</span>
                <span className="text-secondary">{item.text}</span>
              </li>
            ))}
          </ul>
        </div>
      </Band>

      <ContactBand />
    </>
  );
}
