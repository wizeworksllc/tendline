import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { ShieldCheck } from "@tendline/ui/icons";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "No access" };

/** PLAT-01: where a page lands when the API says this person's roles can't see it. */
export default function NoAccessPage() {
  return (
    <>
      <PageHeader title="No access" />
      <Card className="mt-6">
        <CardBody>
          <EmptyState
            icon={<ShieldCheck aria-hidden />}
            title="Your role can't open this page"
            description="Each role sees only the work it does. If you need this page, ask an Owner or Operations manager to change your roles."
            actions={<Link href="/today" className="btn">Go to Today</Link>}
          />
        </CardBody>
      </Card>
    </>
  );
}
