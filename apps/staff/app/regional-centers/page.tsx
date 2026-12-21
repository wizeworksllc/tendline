import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { Landmark } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { ActList } from "@/components/act-list";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { listTodo } from "./centers";
import { CentersTable } from "./centers-table";
import { getCenters } from "./data";
import { AddCenterDialog } from "./dialogs";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.centers.title };
}

/** PLAT-07 (D-114): every Regional Center: what each still needs, then who it sends, who works with it and last month's invoice. */
export default async function RegionalCentersPage() {
  const [list, { lang, t }, can] = await Promise.all([getCenters(), getWords(), rights()]);
  const w = t.office.centers;
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={w.title} description={w.lede} actions={can.settings && <AddCenterDialog />} />
      <ActList title={t.office.billing.home.todo.title} lines={listTodo(list, can, lang)} />
      {list.items.length ? (
        <CentersTable list={list} />
      ) : (
        <Card>
          <CardBody>
            <EmptyState
              icon={<Landmark aria-hidden />}
              title={w.none}
              description={w.noneText}
              actions={<Link href="/billing/private-pay/customers" className="btn">{w.privatePay}</Link>}
            />
          </CardBody>
        </Card>
      )}
    </div>
  );
}
