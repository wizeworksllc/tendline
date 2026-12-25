import { PageModal } from "@/components/page-modal";
import { fullName } from "@/lib/clients";

/** D-152: the modal of a form on an individual's record. Under the title, whose record it is and one line about the task. */
export function FormFrame({
  client,
  tab,
  title,
  lede,
  size,
  children,
}: {
  client: { id: string; firstName: string; lastName: string };
  /** The tab the form belongs to: where closing goes when it was opened by its own address. */
  tab?: { label: string; href: string };
  title: string;
  lede: string;
  size?: "short" | "long";
  children: React.ReactNode;
}) {
  return (
    <PageModal back={tab?.href ?? `/individuals/${client.id}`} title={title} sub={`${fullName(client)}. ${lede}`} {...(size ? { size } : {})}>
      {children}
    </PageModal>
  );
}
