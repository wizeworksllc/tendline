import type { ContentDraft } from "@tendline/contracts";
import { PageHeader } from "@tendline/ui/page-header";
import { PageCrumbs } from "@/components/record-parts";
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
    <div className="flex flex-col gap-page">
      <PageCrumbs
        items={[
          { label: t.office.library.title, href: "/library" },
          ...(draft ? [{ label: draft.title.en, href: `/library/${draft.id}` }] : []),
          { label: draft ? w.edit : w.new },
        ]}
      />
      <PageHeader title={title} description={w.lede} />
      <ContentEditor draft={draft} regions={reach.regions} today={today} now={{ day: today, time }} agency={branding?.shortName ?? branding?.displayName ?? ""} />
    </div>
  );
}
