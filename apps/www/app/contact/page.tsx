import { Heading, Text } from "@wizeworks/silicaui-react";
import { Band, Ruled } from "@/components/band";
import { JsonLd } from "@/components/json-ld";
import { PageHero } from "@/components/page-hero";
import { contactContent as c } from "@/content/contact";
import { contact } from "@/lib/pages";
import { pageGraph, pageMetadata } from "@/lib/seo";
import { site } from "@/lib/site";
import { ContactForm } from "./contact-form";

export const metadata = pageMetadata(contact);

/** MKT-07: an agency asks for a walkthrough. The request is saved and shown to Tendline's operators. */
export default function ContactPage() {
  return (
    <>
      <JsonLd data={pageGraph(contact)} />
      <PageHero h1={c.h1} lead={c.lead} />
      <Band tone="white" label="form-heading">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:gap-16">
          <div className="flex flex-col gap-6">
            <h2 id="form-heading" className="sr-only">Your details</h2>
            <ContactForm />
          </div>
          <div className="flex flex-col gap-10">
            <div className="flex flex-col gap-5">
              <Heading level={2} size={4}>{c.sections.next.heading}</Heading>
              <Ruled items={c.sections.next.items} min="100%" />
            </div>
            <div className="flex flex-col gap-2">
              <Heading level={2} size={5}>{c.sections.write.heading}</Heading>
              <Text className="text-secondary">
                Write to <a href={`mailto:${site.contactEmail}`} className="link font-semibold text-base-content">{site.contactEmail}</a>. Please do not send client information in the form or by email.
              </Text>
            </div>
          </div>
        </div>
      </Band>
    </>
  );
}
