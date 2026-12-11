import { Heading, Text } from "@wizeworks/silicaui-react";
import Link from "next/link";
import { ArrowRight } from "@tendline/ui/icons";
import { Band } from "@/components/band";
import { contact } from "@/lib/pages";
import { site } from "@/lib/site";

/** The last band of every main page: one ask, one button. */
export function ContactBand() {
  return (
    <Band tone="graphite" id="contact" label="contact-heading">
      <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div className="flex max-w-2xl flex-col gap-3">
          <Heading id="contact-heading" level={2} size="display-3">See it with a day from your agency</Heading>
          <Text variant="lead" className="text-secondary">
            A 30-minute walkthrough, using made-up clients shaped like yours. Bring your billing lead.
          </Text>
        </div>
        <div className="flex flex-col gap-2 md:items-end">
          <Link href={contact.path} className="btn btn-primary btn-lg">Book a walkthrough<ArrowRight aria-hidden /></Link>
          <span className="text-sm text-secondary">or write to <a href={`mailto:${site.contactEmail}`} className="link">{site.contactEmail}</a></span>
        </div>
      </div>
    </Band>
  );
}
