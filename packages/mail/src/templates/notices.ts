// The email about new notices (PLAT-04): what happened and what to do, in the
// Notices page's own words, and a button that opens it. Never which client: no
// name, initials, date, place, service or comment, and no record id in the
// link (it carries the notice's own id, and the app asks the person to sign in).
import type { NotificationKind } from "@tendline/contracts";
import type { Template } from "../render.ts";

export interface NoticeItem {
  kind: NotificationKind;
  /** Days left, for a credential. */
  days: number | null;
}

export interface NoticesData {
  /** Every new notice, oldest first. */
  items: NoticeItem[];
  /** One notice: where its button goes, the app's own address for it. */
  open: string;
  /** Several notices: the Notices page. */
  link: string;
}

export const notices: Template<NoticesData> = {
  id: "notices",
  audience: "staff",
  build: ({ items, open, link }, w) => {
    const n = w.notices;
    const first = items[0]!;
    if (items.length === 1) {
      const title = n.title(first.kind, first.days);
      return {
        subject: title,
        preheader: n.action[first.kind],
        blocks: [
          { kind: "heading", text: title },
          { kind: "paragraph", text: n.action[first.kind] },
          { kind: "button", label: n.open[first.kind], href: open },
        ],
        why: n.why,
      };
    }
    // One line a kind, with how many, in the order they came.
    const counts = new Map<string, number>();
    for (const i of items) {
      const title = n.title(i.kind, i.days);
      counts.set(title, (counts.get(title) ?? 0) + 1);
    }
    const [top] = counts.keys();
    return {
      subject: n.subject(items.length, top!, counts.size === 1),
      preheader: n.preheader,
      blocks: [
        { kind: "heading", text: n.heading(items.length) },
        { kind: "rows", rows: [...counts].map(([title, count]) => [title, String(count)]) },
        { kind: "button", label: n.button, href: link },
      ],
      why: n.why,
    };
  },
};
