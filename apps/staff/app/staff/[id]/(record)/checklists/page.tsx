import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SidePanelBody } from "@tendline/ui/side-panel";
import { ViewPanel } from "@/components/view-panel";
import { getWords } from "@/lib/lang";
import { ChecklistsPanel } from "../../../people-panels";
import { staffLists, staffPage } from "../../../tabs";
import { staffFrame } from "../../frame";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.records.staff.joining };
}

/** STAFF-06: this person's joining and leaving steps, to tick, in the side panel. The office alone. */
export default async function StaffListsPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, { t }] = await Promise.all([params, getWords()]);
  const { person, checklists } = await staffFrame(id);
  if (!checklists) notFound();
  return (
    <ViewPanel path={staffLists(id)} back={staffPage(id)} title={t.office.records.staff.joining} sub={person.name}>
      <SidePanelBody>
        <ChecklistsPanel data={checklists} person={person} office beside />
      </SidePanelBody>
    </ViewPanel>
  );
}
