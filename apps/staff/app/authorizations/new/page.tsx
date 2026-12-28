import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { people } from "@/app/plans/data";
import { PageModal } from "@/components/page-modal";
import { listName } from "@/lib/clients";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { AddAuthorizationForm } from "../add-form";
import { LIST } from "../authorizations";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.authorizations.add };
}

/** AUTH-01, AUTH-08: add an authorization without opening the individual first. Only those who write authorizations. */
export default async function AddAuthorizationPage() {
  const [can, { t }] = await Promise.all([rights(), getWords()]);
  if (!can.authorizations) notFound();
  const { clients } = await people();
  const w = t.authorizations;
  return (
    <PageModal back={LIST} title={w.add} sub={w.form.text} size="short">
      <AddAuthorizationForm people={clients.filter((c) => c.status !== "discharged").map((c) => ({ value: c.id, label: listName(c) }))} />
    </PageModal>
  );
}
