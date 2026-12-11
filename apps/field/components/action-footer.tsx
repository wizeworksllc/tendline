/**
 * The fixed footer of a task screen, where the dock would be: the screen's
 * one main action. On a phone the button is full width; from 768 px it is the
 * bottom strip of the page panel (navigation.md §5), with the button at its
 * natural width on the right and any note or error on the left.
 */
export function ActionFooter({ children }: { children: React.ReactNode }) {
  return (
    <footer
      data-action-footer="all"
      className="fixed inset-x-0 bottom-0 z-20 flex flex-col gap-2 border-t border-base-300 bg-base-100 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] md:inset-x-2 md:bottom-2 md:h-(--action-footer-h) md:flex-row md:items-center md:justify-end md:gap-6 md:rounded-b-box md:border md:px-8 md:py-0 lg:px-10 md:[&>p]:mr-auto md:[&>[role=alert]]:mr-auto"
    >
      {children}
    </footer>
  );
}
