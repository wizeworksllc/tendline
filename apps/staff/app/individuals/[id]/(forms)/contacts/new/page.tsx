import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { getClient } from "../../../../data";
import { ContactForm } from "../../../forms";
import { FormFrame } from "../../form-frame";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.clients.contacts.add };
}

/** CLIENT-01 (D-131): a contact has eight fields, so it is added on its own page. */
export default async function AddContactPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [client, can, { t, terms }] = await Promise.all([getClient(id), rights(), getWords()]);
  if (!client || client.status === "discharged" || !can.clientEdit) notFound();
  const w = t.clients.contacts;
  return (
    <FormFrame client={client} tab={{ label: terms.clientTab.contacts, href: `/individuals/${client.id}/contacts` }} title={w.add} lede={w.addLede}>
      <ContactForm clientId={client.id} homeLanguage={client.language} />
    </FormFrame>
  );
}
