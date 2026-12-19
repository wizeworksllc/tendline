import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import type { Directory } from "@tendline/contracts";
import { Contact } from "@tendline/ui/icons";
import { AppBar, PAGE } from "@/components/app-bar";
import { getWords } from "@/lib/lang";
import { read } from "@/lib/read";
import { PeopleList } from "./people-list";

export async function generateMetadata() {
  return { title: (await getWords()).t.people.directory.title };
}

/** STAFF-07: every active colleague, with their work phone and email. No address, pay or credentials. */
export default async function DirectoryPage() {
  const [{ items, regions }, { t, f }] = await Promise.all([read<Directory>("/directory"), getWords()]);
  const w = t.people.directory;
  return (
    <>
      <AppBar title={w.title} />
      <main className={`${PAGE} flex flex-col gap-4 pb-28 md:gap-5 lg:pb-12`}>
        <p className="max-w-prose text-sm text-secondary md:text-base">{`${w.lede} ${w.count(items.length)}.`}</p>
        {items.length ? (
          <PeopleList people={items.map((p) => ({ ...p, shownPhone: p.phone ? f.phone(p.phone) : null }))} regions={regions} />
        ) : (
          <Card>
            <CardBody>
              <EmptyState icon={<Contact aria-hidden />} title={w.none} description={w.noneText} />
            </CardBody>
          </Card>
        )}
      </main>
    </>
  );
}
