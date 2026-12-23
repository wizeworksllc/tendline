import type { ComponentProps, ReactNode } from "react";
import { Card, CardBody, Heading } from "@wizeworks/silicaui-react";
import { ChevronRight } from "../../icons";

/**
 * D-132: one section of a settings page. The heading, with the section's one
 * button at its right (Edit for values, Add for a list), then its card. A
 * line under the heading only when the section needs one. The office and the
 * consultant app use this one copy.
 */
export function SettingsSection({
  id,
  title,
  lede,
  actions,
  hideTitle,
  className,
  children,
}: {
  id: string;
  title: ReactNode;
  lede?: ReactNode;
  actions?: ReactNode;
  /** The title for a screen reader only, where the page title already says it. */
  hideTitle?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className={`flex flex-col gap-3 ${className ?? ""}`}>
      {hideTitle && !actions && !lede ? (
        <Heading level={2} size={5} id={id} className="sr-only">{title}</Heading>
      ) : (
        <div className="flex flex-col gap-0.5">
          <div className="flex min-h-10 flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <Heading level={2} size={5} id={id} className={hideTitle ? "sr-only" : undefined}>{title}</Heading>
            {actions && <div className="ms-auto flex flex-wrap items-center justify-end gap-x-4 gap-y-1">{actions}</div>}
          </div>
          {lede && <p className="max-w-prose text-secondary">{lede}</p>}
        </div>
      )}
      {children}
    </section>
  );
}

/** D-132: the rules of a switch section, one card, one row each (`RuleSwitch`). */
export function SwitchCard({ children }: { children: ReactNode }) {
  return (
    <Card>
      <CardBody className="divide-y divide-base-300 py-1 *:py-4">{children}</CardBody>
    </Card>
  );
}

/** D-132: a value, with the line under it that says where it is used ("On invoices"). */
export const Used = ({ value, where }: { value: ReactNode; where: ReactNode }) => (
  <span className="flex flex-col items-end gap-0.5 text-end">
    <span>{value}</span>
    <span className="text-sm text-secondary">{where}</span>
  </span>
);

/**
 * D-64, D-132: the name in a settings list row. A button stretched over the
 * row (`row-link`) that opens the item in a dialog, so the whole row opens it.
 * The dialog's trigger: `trigger={<RowButton>{name}</RowButton>}`.
 */
export function RowButton({ children, ...props }: ComponentProps<"button">) {
  return (
    <button type="button" {...props} className="row-link cursor-pointer text-start font-semibold">
      {children}
    </button>
  );
}

/** The chevron at the end of a row that opens. Gone once the table stacks into cards (`stack="xl"`). */
export const RowChevron = () => (
  <td className="w-px text-end @max-xl:hidden">
    <ChevronRight aria-hidden className="inline size-4 text-secondary" />
  </td>
);
