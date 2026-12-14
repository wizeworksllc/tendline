import { EmptyState } from "@wizeworks/silicaui-react";
import { Users } from "@tendline/ui/icons";
import { AppBar, PAGE } from "@/components/app-bar";
import { getWords } from "@/lib/lang";
import { myClients } from "./data";
import { ClientList } from "./client-list";

// The tab title stays generic: a client's name is PHI and browser history keeps titles.
export async function generateMetadata() {
  return { title: (await getWords()).t.clients.title };
}

/** VISIT-15: the people this consultant works with, to open their address, contacts and plan. */
export default async function ClientsPage() {
  const [{ items, today }, { t, f }] = await Promise.all([myClients(), getWords()]);
  const rows = items.map((c) => ({ ...c, next: c.nextVisit ? t.clients.next(f.when(c.nextVisit, today)) : t.clients.noNext }));
  return (
    <>
      <AppBar title={t.clients.title} />
      <main className={`${PAGE} flex flex-col gap-4 pb-28 lg:pb-12 md:gap-5`}>
        <p className="max-w-prose text-sm text-secondary md:text-base">{t.clients.lede}</p>
        {items.length === 0 ? (
          <EmptyState icon={<Users aria-hidden />} title={t.clients.none} description={t.clients.noneText} />
        ) : (
          <ClientList clients={rows} />
        )}
      </main>
    </>
  );
}
