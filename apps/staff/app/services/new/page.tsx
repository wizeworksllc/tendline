import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { Landmark } from "@tendline/ui/icons";
import { PageModal } from "@/components/page-modal";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { listRegionalCenters } from "../../regional-centers/data";
import { NewServiceForm } from "../../regional-centers/service-dialogs";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.centers.form.addService };
}

/** PLAT-07 (D-147): add a service without knowing it lives on a Regional Center: the form asks who pays first. Only those who change settings. */
export default async function AddServicePage() {
  const [can, { t }] = await Promise.all([rights(), getWords()]);
  if (!can.settings) notFound();
  const w = t.office.services;
  const add = t.office.centers.form;
  const centers = (await listRegionalCenters()).filter((c) => c.active);
  return (
    <PageModal back="/services" title={add.addService} sub={w.addText}>
      {centers.length ? (
        <NewServiceForm centers={Object.fromEntries(centers.map((c) => [c.id, c.name]))} back="/services" />
      ) : (
        <Card>
          <CardBody>
            <EmptyState icon={<Landmark aria-hidden />} title={w.noCenter} description={w.noCenterText} actions={<Link href="/regional-centers/new" className="btn btn-primary">{add.add}</Link>} />
          </CardBody>
        </Card>
      )}
    </PageModal>
  );
}
