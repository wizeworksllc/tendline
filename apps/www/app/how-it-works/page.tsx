import { Heading, Text } from "@wizeworks/silicaui-react";
import { Band, BandHead, Ruled } from "@/components/band";
import { ContactBand } from "@/components/contact-band";
import { ApprovalsCard, ConsultantPhone, CrisisCall, RecordCard, type RecordRow } from "@/components/frames";
import { JsonLd } from "@/components/json-ld";
import { PageHero } from "@/components/page-hero";
import { Photo } from "@/components/photo";
import { howItWorksContent as c, steps } from "@/content/how-it-works";
import { howItWorks } from "@/lib/pages";
import { photos } from "@/lib/photos";
import { howTo, pageGraph, pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata(howItWorks);

const s = c.sections;

const referral: RecordRow[] = [
  { title: "New referral: M.T.", detail: "From the service coordinator at the Regional Center, 9:12 AM", state: { text: "Reply by tomorrow, 9:12 AM", tone: "warning" } },
  { title: "Assigned", detail: "BCBA: Ana Ruiz. Consultant: Daniela Ortiz", state: { text: "Ready to schedule", tone: "ok" } },
];
const plan: RecordRow[] = [
  { title: "Crisis plan, version 3", detail: "Written by Ana Ruiz from the agency’s template", state: { text: "Signed by guardian", tone: "ok" } },
  { title: "Behavior plan, version 2", detail: "Sent to the family on Monday", state: { text: "Waiting for signature", tone: "waiting" } },
];
const billing: RecordRow[] = [
  { title: "Worksheet: Regional Center A, February", detail: "212 lines, laid out in eBilling’s order", state: { text: "Ready to enter", tone: "ok" } },
  { title: "Held: 3 lines", detail: "Authorization ended before the visit date", state: { text: "Fix before billing", tone: "error" } },
  { title: "Payroll export, February 1 to 15", detail: "Hours and road miles for 24 people", state: { text: "Ready", tone: "ok" } },
];

const frames: Record<(typeof steps)[number], React.ReactNode> = {
  referral: <RecordCard title="Intake" aside="Tuesday, March 2" rows={referral} />,
  plan: <RecordCard title="Plans for M.T." rows={plan} />,
  visit: <ConsultantPhone />,
  review: <ApprovalsCard />,
  billing: <RecordCard title="Billing" aside="Built last night" rows={billing} />,
  crisis: <CrisisCall current={0} />,
};

/** MKT-01: the six steps from referral to billing, each with the screen it happens on. */
export default function HowItWorksPage() {
  return (
    <>
      <JsonLd data={pageGraph(howItWorks, [howTo(howItWorks, c.h1, steps.map((k) => s[k]))])} />
      <PageHero h1={c.h1} lead={c.lead} photo={photos.sessionAtTheKitchenTable} />

      <section aria-label="The steps" className="bg-base-100">
        <ol>
          {steps.map((key, i) => {
            const step = s[key];
            return (
              <li key={key} className={i % 2 ? "bg-base-200" : "bg-base-100"}>
                <Band tone={i % 2 ? "paper" : "white"} label={`step-${key}`} className="py-14 sm:py-16 lg:py-20">
                  <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-2 lg:gap-14">
                    <div className={`flex flex-col gap-3 ${i % 2 ? "lg:order-2" : ""}`}>
                      <span className="font-mono text-xl text-primary">{String(i + 1).padStart(2, "0")}</span>
                      <Heading id={`step-${key}`} level={2} size={3}>{step.heading}</Heading>
                      <span className="text-sm font-semibold text-secondary">{step.who}</span>
                      <Text className="max-w-xl">{step.intro}</Text>
                    </div>
                    <div className={i % 2 ? "lg:order-1" : ""}>{frames[key]}</div>
                  </div>
                </Band>
              </li>
            );
          })}
        </ol>
      </section>

      <Band tone="graphite" label="field-heading">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1fr_1fr] lg:gap-14">
          <div className="flex flex-col gap-8">
            <BandHead id="field-heading" heading={s.field.heading} intro={s.field.intro} />
            <Ruled items={s.field.items} min="12rem" />
          </div>
          <div className="aspect-[16/9] overflow-hidden rounded-box lg:aspect-auto">
            <Photo photo={photos.drivingInTheRain} sizes="(min-width: 1024px) 520px, 100vw" />
          </div>
        </div>
      </Band>

      <Band label="start-heading">
        <div className="flex flex-col gap-10">
          <BandHead id="start-heading" heading={s.start.heading} intro={s.start.intro} />
          <ol className="grid grid-cols-1 gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
            {s.start.items.map((item, i) => (
              <li key={item.title} className="flex flex-col gap-1.5 border-t-2 border-base-content pt-4">
                <span className="font-mono text-primary">{i + 1}</span>
                <span className="font-semibold">{item.title}</span>
                <span className="text-secondary">{item.text}</span>
              </li>
            ))}
          </ol>
        </div>
      </Band>

      <ContactBand />
    </>
  );
}
