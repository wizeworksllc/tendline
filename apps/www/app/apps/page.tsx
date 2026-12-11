import { Heading, Text } from "@wizeworks/silicaui-react";
import { Band, Points } from "@/components/band";
import { ContactBand } from "@/components/contact-band";
import { ConsultantPhone, PortalPhone, ReferralWindow, StaffWindow } from "@/components/frames";
import { JsonLd } from "@/components/json-ld";
import { PageHero } from "@/components/page-hero";
import { appsContent as c } from "@/content/apps";
import { apps } from "@/lib/pages";
import { photos } from "@/lib/photos";
import { pageGraph, pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata(apps);

const order = ["staff", "consultant", "portal", "website"] as const satisfies readonly (keyof typeof c.sections)[];
const frames: Record<(typeof order)[number], React.ReactNode> = {
  staff: <StaffWindow />,
  consultant: <ConsultantPhone />,
  portal: <PortalPhone />,
  website: <ReferralWindow />,
};

/** MKT-01: the four apps, each with who uses it, what it does and a picture of it. */
export default function AppsPage() {
  return (
    <>
      <JsonLd data={pageGraph(apps)} />
      <PageHero h1={c.h1} lead={c.lead} photo={photos.motherAndDaughterWithTablet} />

      {order.map((key, i) => {
        const app = c.sections[key];
        return (
          <Band key={key} tone={i % 2 ? "paper" : "white"} label={`app-${key}`}>
            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-2 lg:gap-14">
              <div className={`flex flex-col gap-4 ${i % 2 ? "lg:order-2" : ""}`}>
                <span className="font-mono text-xl text-primary">{String(i + 1).padStart(2, "0")}</span>
                <Heading id={`app-${key}`} level={2} size="display-3">{app.heading}</Heading>
                <span className="text-sm font-semibold text-secondary">{app.who}</span>
                <Text variant="lead">{app.intro}</Text>
                <Points points={app.points} />
              </div>
              <div className={i % 2 ? "lg:order-1" : ""}>{frames[key]}</div>
            </div>
          </Band>
        );
      })}

      <ContactBand />
    </>
  );
}
