import type { PortalPlanChange } from "@tendline/contracts";
import type { PortalWords } from "@tendline/i18n";
import { Minus, Plus } from "@tendline/ui/icons";

/**
 * One changed section of a plan, then what was added and taken out. On the plan
 * page the section's name jumps to it; on the sign page it is plain text.
 */
export function ChangeItem({ change, t, link = false }: { change: PortalPlanChange; t: PortalWords; link?: boolean }) {
  const lines = [...change.added.map((x) => ({ x, added: true })), ...change.removed.map((x) => ({ x, added: false }))];
  return (
    <li className={`flex flex-col gap-1 border-t py-2.5 first:border-t-0 ${link ? "border-primary/15" : "border-base-300"}`}>
      {link ? (
        <a href={`#${change.key}`} className="link link-hover -my-2.5 inline-flex min-h-11 items-center self-start font-semibold text-primary">
          {change.title}
        </a>
      ) : (
        <span className="font-semibold">{change.title}</span>
      )}
      {lines.length === 0 ? (
        <p className="text-sm">{t.reworded}</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {lines.map(({ x, added }) => (
            <li key={`${added}-${x}`} className="flex items-start gap-2 text-sm">
              {added ? <Plus aria-hidden className="mt-0.5 size-4 shrink-0 text-success" /> : <Minus aria-hidden className="mt-0.5 size-4 shrink-0 text-error" />}
              <span>
                <span className="font-medium">{added ? t.added : t.removed}: </span>
                {x}
              </span>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}
