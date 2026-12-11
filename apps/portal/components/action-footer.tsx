/**
 * A task screen's one main action. On a phone it is fixed to the bottom,
 * where the dock would be. On a tablet or computer the bar keeps the button
 * at its natural width on the right; `inline` puts it at the end of the form instead.
 */
export function ActionFooter({ children, inline = false, className = "" }: { children: React.ReactNode; inline?: boolean; className?: string }) {
  const wide = inline
    ? "md:static md:z-auto md:flex-row md:justify-end md:border-0 md:bg-transparent md:px-8 md:pt-0 md:pb-12 lg:px-10"
    : "md:inset-x-2 md:bottom-2 md:flex-row md:justify-end md:rounded-b-box md:border md:px-8 md:pb-4 lg:px-10";
  return (
    <footer
      className={`fixed inset-x-0 bottom-0 z-20 flex flex-col gap-2 border-t border-base-300 bg-base-100 px-5 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))] ${wide} ${className}`}
    >
      {children}
    </footer>
  );
}
