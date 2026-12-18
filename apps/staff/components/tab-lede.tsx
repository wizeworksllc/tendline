/**
 * The line that opens a record tab: what the tab holds, and its actions.
 * From 768 px the actions keep their spot at the right and the words wrap beside them;
 * on a phone they share the full width under the words.
 */
export function TabLede({ text, children }: { text: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 md:flex-nowrap">
      <p className="max-w-prose text-secondary">{text}</p>
      {children && <div className="flex shrink-0 gap-2 max-sm:w-full max-sm:*:flex-1 sm:ms-auto">{children}</div>}
    </div>
  );
}
