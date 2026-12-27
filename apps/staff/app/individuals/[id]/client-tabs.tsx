import type { ClientDetail, ClientTab } from "@tendline/contracts";
import { RecordTabs } from "@/components/record-tabs";
import { getWords } from "@/lib/lang";

const COUNTED: Partial<Record<ClientTab, keyof ClientDetail["counts"]>> = { "service-logs": "serviceLogs", notes: "notes", plans: "plans", goals: "goals", documents: "documents", "crisis-calls": "crisisCalls" };

/** CLIENT-01: the tabs of an individual's record that the reader may open. */
export async function ClientTabs({ id, counts, tabs }: { id: string; counts: ClientDetail["counts"]; tabs: readonly ClientTab[] }) {
  const { t, terms } = await getWords();
  const base = `/individuals/${id}`;
  return (
    <RecordTabs
      label={t.clients.record.tabs}
      tabs={tabs.map((tab) => ({ key: tab, label: terms.clientTab[tab], href: tab === "overview" ? base : `${base}/${tab}`, count: COUNTED[tab] && counts[COUNTED[tab]] }))}
    />
  );
}
