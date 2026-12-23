import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { getClient, getContacts } from "../../../../../data";
import { ContactForm } from "../../../../forms";
import { FormFrame } from "../../../form-frame";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.clients.contacts.editPage };
}

/** CLIENT-01 (D-131): change a contact on its own page. */
export default async function EditContactPage({ params }: { params: Promise<{ id: string; contactId: string }> }) {
  const { id, contactId } = await params;
  const [client, list, can, { t, terms }] = await Promise.all([getClient(id), getContacts(id), rights(), getWords()]);
  const contact = list?.items.find((c) => c.id === contactId);
  if (!client || !contact || client.status === "discharged" || !can.clientEdit) notFound();
  const w = t.clients.contacts;
  return (
    <FormFrame client={client} tab={{ label: terms.clientTab.contacts, href: `/individuals/${client.id}/contacts` }} title={w.editTitle(contact.name)} lede={w.dialogText}>
      <ContactForm clientId={client.id} contact={contact} homeLanguage={client.language} />
    </FormFrame>
  );
}
