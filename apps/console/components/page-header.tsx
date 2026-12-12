/** The title row every console page starts with: what the page is, and its main action on the right. */
export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-1">
        <h1>{title}</h1>
        {description && <p className="max-w-prose text-secondary">{description}</p>}
      </div>
      {/* On a phone the actions take the full width, so the main one is a full-width button under the title. */}
      {actions && <div className="flex w-full shrink-0 gap-2 *:flex-1 sm:w-auto sm:*:flex-none">{actions}</div>}
    </header>
  );
}
