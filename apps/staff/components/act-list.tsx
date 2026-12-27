import { PageAlerts } from "@tendline/ui/alerts";

export interface ActLine {
  /** Kept in the reader's browser once dismissed, so never a name. A line about a count has the count in it: one more is new. */
  key: string;
  label: string;
  text: string;
  /** What to do about it: a link, or a step that runs in place. A line the reader can only read has neither. */
  act?: string;
  href?: string;
  /** Runs the step and answers why it was refused, or null once done. */
  run?: () => Promise<string | null>;
}

/**
 * BILL-05 (D-107, D-158): the things to act on for a list or record page, in the app's pill, each with its one step.
 * `name`: the page, with the record's id on a record. A home uses To do (HomeTodo, D-132) instead.
 */
export function ActAlerts({ name, lines }: { name: string; lines: ActLine[] }) {
  return (
    <PageAlerts
      name={name}
      groups={[
        {
          key: "act",
          tone: "warning",
          ids: lines.map((x) => x.key),
          items: lines.map((x) => ({
            id: x.key,
            title: x.label,
            text: x.text,
            ...(x.act && x.href ? { act: { label: x.act, href: x.href } } : x.act && x.run ? { act: { label: x.act, run: x.run } } : {}),
          })),
        },
      ]}
    />
  );
}
