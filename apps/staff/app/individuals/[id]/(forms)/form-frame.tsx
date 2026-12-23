import { PageHeader } from "@tendline/ui/page-header";
import { PageCrumbs } from "@/components/record-parts";
import { fullName } from "@/lib/clients";
import { getWords } from "@/lib/lang";

/**
 * D-131 (form pages): the frame of a form on an individual's record. The
 * breadcrumb (the list, the individual, the task), the task as the title with
 * one line under it, no header buttons, then the form.
 */
export async function FormFrame({
  client,
  tab,
  title,
  lede,
  children,
}: {
  client: { id: string; firstName: string; lastName: string };
  /** The tab the form belongs to, as a breadcrumb step: Contacts, Goals. */
  tab?: { label: string; href: string };
  title: string;
  lede: string;
  children: React.ReactNode;
}) {
  const { t } = await getWords();
  return (
    <div className="flex flex-col gap-page">
      <PageCrumbs
        items={[
          { label: t.clients.list.title, href: "/individuals" },
          { label: fullName(client), href: `/individuals/${client.id}` },
          ...(tab ? [tab] : []),
          { label: title },
        ]}
      />
      <PageHeader title={title} description={lede} />
      {children}
    </div>
  );
}
