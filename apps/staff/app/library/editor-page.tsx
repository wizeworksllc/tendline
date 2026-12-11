import Link from "next/link";
import { Breadcrumb } from "@wizeworks/silicaui-react";
import type { ContentDraft } from "@tendline/contracts";
import { PageHeader } from "@/components/page-header";
import { readerToday, readerZone } from "@/lib/zone";
import { getReach } from "./data";
import { ContentEditor } from "./editor";

/** The editor's frame: the trail, the title, and the editor with today's date on the reader's clock. */
export async function EditorPage({ draft }: { draft: ContentDraft | null }) {
  const [today, zone, reach] = await Promise.all([readerToday(), readerZone(), getReach([], [])]);
  const time = new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", ...(zone ? { timeZone: zone } : {}) });
  const title = draft ? `Edit: ${draft.title.en}` : "New item";
  return (
    <div className="flex flex-col gap-5">
      <Breadcrumb>
        <li><Link href="/library">News and library</Link></li>
        {draft && <li><Link href={`/library/${draft.id}`}>{draft.title.en}</Link></li>}
        <li><span aria-current="page">{draft ? "Edit" : "New"}</span></li>
      </Breadcrumb>
      <PageHeader title={title} description="Write it in English, and in Spanish when families or Spanish-speaking staff read it. Choose who sees it, then publish." />
      <ContentEditor draft={draft} regions={reach.regions} today={today} now={{ day: today, time }} />
    </div>
  );
}
