import Link from "next/link";
import { Card, CardBody, Heading, Text } from "@wizeworks/silicaui-react";
import { VISIT_CHECKS } from "@tendline/contracts";
import { ArrowRight } from "@tendline/ui/icons";
import { Band, BandHead, Points, Ruled, Width } from "@/components/band";
import { ContactBand } from "@/components/contact-band";
import { AgencyPreview, CHECK_ICON, CrisisCall, PaceBars, SHOWCASES, VisitResult } from "@/components/frames";
import { JsonLd } from "@/components/json-ld";
import { Photo } from "@/components/photo";
import { homeContent as c } from "@/content/home";
import { apps, contact, forAgencies, home, howItWorks, security } from "@/lib/pages";
import { photos } from "@/lib/photos";
import { pageGraph, pageMetadata, softwareApplication } from "@/lib/seo";

export const metadata = pageMetadata(home);

const s = c.sections;
/** The photo beside each kind of place in the "work" band, in the order of its items. */
const workPhotos = [photos.sessionAtTheKitchenTable, photos.caregiverAndResident, photos.drivingInTheRain];

/** MKT-01: the landing page, as the canvas draws it, with photographs of the work beside the product. */
export default function HomePage() {
  return (
    <>
      <JsonLd data={pageGraph(home, [softwareApplication([...s.visits.items, ...s.apps.items])])} />

      {/*
        D-39: the first screen is the words and a real photograph of the work,
        nothing else. On a wide screen the words sit on solid Graphite and the
        photo fills the right half to the edge; on a phone the photo follows
        the words. One primary action; the second is a plain link (do-not-do).
      */}
      <section aria-labelledby="hero-heading" data-theme="tendline-graphite" className="relative bg-base-100 text-base-content">
        <Width>
          <div className="flex flex-col gap-6 py-14 sm:py-20 lg:min-h-[38rem] lg:w-[55%] lg:justify-center lg:py-24 lg:pr-12">
            <Heading id="hero-heading" level={1} size="display-2">{c.h1}</Heading>
            <Text variant="lead" className="text-secondary">{c.lead}</Text>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
              <Link href={contact.path} className="btn btn-primary btn-lg">Book a walkthrough</Link>
              <Link href={howItWorks.path} className="link link-hover inline-flex items-center gap-1.5 font-semibold">
                See how it works
                <ArrowRight aria-hidden className="size-4" />
              </Link>
            </div>
          </div>
        </Width>
        <div className="aspect-[4/3] sm:aspect-[16/9] lg:absolute lg:inset-y-0 lg:right-0 lg:aspect-auto lg:w-[45%]">
          <Photo photo={photos.helpingABoyDraw} priority rounded={false} className="object-[45%_35%]" sizes="(min-width: 1024px) 45vw, 100vw" />
        </div>
      </section>

      <Band tone="white" label="work-heading">
        <div className="flex flex-col gap-10">
          <BandHead id="work-heading" heading={s.work.heading} intro={s.work.intro} />
          <ul className="grid grid-cols-1 gap-8 md:grid-cols-3">
            {s.work.items.map((item, i) => {
              const photo = workPhotos[i];
              return (
                <li key={item.title} className="flex flex-col gap-4">
                  {photo && (
                    <div className="aspect-[3/2] overflow-hidden rounded-box">
                      <Photo photo={photo} sizes="(min-width: 768px) 33vw, 100vw" />
                    </div>
                  )}
                  <span className="font-semibold">{item.title}</span>
                  <span className="-mt-2 text-secondary">{item.text}</span>
                </li>
              );
            })}
          </ul>
        </div>
      </Band>

      <Band label="visits-heading">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-2 lg:gap-14">
          <div className="flex flex-col gap-6">
            <BandHead id="visits-heading" heading={s.visits.heading} intro={s.visits.intro} />
            <Points points={s.visits.points} />
            <Link href={howItWorks.path} className="btn self-start">See a visit from start to finish<ArrowRight aria-hidden /></Link>
          </div>
          <div className="flex flex-col gap-4">
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {VISIT_CHECKS.map((check, i) => {
                const Icon = CHECK_ICON[check];
                const item = s.visits.items[i];
                return item && (
                  <li key={check}>
                    <Card className="h-full bg-base-100">
                      <CardBody className="gap-2">
                        <Icon aria-hidden className="size-6 text-primary" />
                        <span className="font-semibold">{item.title}</span>
                        <span className="text-sm text-secondary">{item.text}</span>
                      </CardBody>
                    </Card>
                  </li>
                );
              })}
            </ul>
            <VisitResult />
          </div>
        </div>
      </Band>

      <Band tone="white" label="auth-heading">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-2 lg:gap-14">
          <div className="flex flex-col gap-6">
            <BandHead id="auth-heading" heading={s.authorizations.heading} intro={s.authorizations.intro} />
            <div className="hidden aspect-[3/2] overflow-hidden rounded-box lg:block">
              <Photo photo={photos.workingOnALaptop} sizes="560px" />
            </div>
          </div>
          <PaceBars />
        </div>
      </Band>

      <Band tone="graphite" label="crisis-heading">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-2 lg:gap-14">
          <div className="flex flex-col gap-6">
            <BandHead id="crisis-heading" heading={s.crisis.heading} intro={s.crisis.intro} />
            <Points points={s.crisis.points} />
            <div className="aspect-[3/2] overflow-hidden rounded-box">
              <Photo photo={photos.phoneCall} sizes="(min-width: 1024px) 560px, 100vw" />
            </div>
          </div>
          <div className="lg:pt-24">
            <CrisisCall />
          </div>
        </div>
      </Band>

      <Band label="brand-heading">
        <div className="flex flex-col gap-10">
          <BandHead id="brand-heading" heading={s.brand.heading} intro={s.brand.intro} />
          <div className="flex flex-wrap gap-4">
            {SHOWCASES.map((a) => <AgencyPreview key={a.theme} agency={a} />)}
          </div>
          <Ruled items={s.brand.items} />
          <Link href={forAgencies.path} className="btn self-start">See what your agency sets<ArrowRight aria-hidden /></Link>
        </div>
      </Band>

      <Band tone="white" id="security" label="security-heading">
        <div className="flex flex-col gap-10">
          <BandHead id="security-heading" heading={s.security.heading} intro={s.security.intro} />
          <Ruled items={s.security.items} />
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-secondary">{s.security.note}</span>
            <Link href={security.path} className="btn shrink-0">Read how Tendline protects data<ArrowRight aria-hidden /></Link>
          </div>
        </div>
      </Band>

      <Band id="apps" label="apps-heading">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1.2fr_1fr] lg:gap-14">
          <div className="flex flex-col gap-8">
            <Heading id="apps-heading" level={2} size="display-3">{s.apps.heading}</Heading>
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {s.apps.items.map((a) => (
                <li key={a.title}>
                  <Card className="h-full bg-base-100">
                    <CardBody className="gap-2">
                      <span className="font-semibold">{a.title}</span>
                      <span className="text-sm text-secondary">{a.text}</span>
                    </CardBody>
                  </Card>
                </li>
              ))}
            </ul>
            <p className="text-secondary">{s.apps.note}</p>
            <Link href={apps.path} className="btn self-start">See the four apps<ArrowRight aria-hidden /></Link>
          </div>
          <div className="aspect-[4/5] overflow-hidden rounded-box lg:aspect-auto">
            <Photo photo={photos.motherAndDaughterWithTablet} sizes="(min-width: 1024px) 480px, 100vw" />
          </div>
        </div>
      </Band>

      <ContactBand />
    </>
  );
}
