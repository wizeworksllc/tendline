import Link from "next/link";
import { Breadcrumb } from "@wizeworks/silicaui-react";
import type { ContentDraft } from "@tendline/contracts";
import { PageHeader } from "@/components/page-header";
import { getBranding } from "@/lib/api";
import { getWords } from "@/lib/lang";
import { readerToday, readerZone } from "@/lib/zone";
import { getReach } from "./data";
import { ContentEditor } from "./editor";

/** The editor's frame: the trail, the title, and the editor with today's date on the reader's clock. */
export async function EditorPage({ draft }: { draft: ContentDraft | null }) {
  const [today, zone, reach, { t }, branding] = await Promise.all([readerToday(), readerZone(), getReach([], []), getWords(), getBranding()]);
  const w = t.office.library.editor;
  const time = new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", ...(zone ? { timeZone: zone } : {}) });
  // The item's title is in the trail; the page title stays short.
  const title = draft ? w.editTitle : w.newTitle;
  return (
    <div className="flex flex-col gap-6">
      <Breadcrumb>
        <li><Link href="/library">{t.office.library.title}</Link></li>
        {draft && <li><Link href={`/library/${draft.id}`}>{draft.title.en}</Link></li>}
        <li><span aria-current="page">{draft ? w.edit : w.new}</span></li>
      </Breadcrumb>
      <PageHeader title={title} description={w.lede} />
      <ContentEditor draft={draft} regions={reach.regions} today={today} now={{ day: today, time }} agency={branding?.shortName ?? branding?.displayName ?? ""} />
    </div>
  );
}
