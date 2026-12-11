import { Download } from "@tendline/ui/icons";

/**
 * VISIT-01: the visits shown as a spreadsheet. On a phone it is an icon button on
 * the same row as the dates; the words stay for screen readers.
 */
export function ExportLink({ href, label }: { href: string; label: string }) {
  return (
    <a href={href} className="btn btn-ghost max-sm:btn-square" download title={label}>
      <Download aria-hidden />
      <span className="max-sm:sr-only">{label}</span>
    </a>
  );
}
