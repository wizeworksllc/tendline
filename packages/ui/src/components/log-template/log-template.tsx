import { useId, type ReactNode } from "react";
import type { ClientService } from "@tendline/contracts";
import { logTemplateText, type Lang } from "@tendline/i18n";

export interface LogTemplateFacts {
  /** The kind of the service, which picks the template. Null: the service has no kind yet. */
  kind: ClientService | null;
  /** The version this log is on; 0 is the standard form. */
  version: number;
  /** The template's version now, when it can differ from the log's. */
  newest?: number;
  lang: Lang;
}

/** VISIT-34 (D-163): which template a service log is written on. Two quiet lines: it informs, it is not a heading. */
export function LogTemplate({ id, kind, version, newest = version, lang }: LogTemplateFacts & { id?: string }) {
  const w = logTemplateText({ kind, version, newest }, lang);
  return (
    <p className="min-w-0 text-sm text-secondary">
      <span id={id}>
        <span className="block">{w.label}</span>
        <span className="block">{w.name}</span>
      </span>
      {w.kept && <span className="block">{w.kept}</span>}
    </p>
  );
}

/** What is written on a service log, under the name of its template. `form`: a part of a form, not of a panel. `action`: one link at the right. */
export function LogTemplateSection({ form = false, action, children, ...facts }: LogTemplateFacts & { form?: boolean; action?: ReactNode; children: ReactNode }) {
  const id = useId();
  const top = (
    <div className="flex items-start justify-between gap-3">
      <LogTemplate id={id} {...facts} />
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
  return form ? (
    <fieldset data-form-section aria-labelledby={id} className="flex min-w-0 flex-col gap-4 border-t border-base-200 pt-6 first:border-t-0 first:pt-0">
      {top}
      {children}
    </fieldset>
  ) : (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      {top}
      {children}
    </section>
  );
}
