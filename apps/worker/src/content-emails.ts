// CONTENT-07: one email to each family member or facility contact with a portal
// sign-in when news or a guide for them goes live. The email names the agency
// only, never the item or a client, and links to the portal's Documents. Items
// that went live more than two days ago get no email, as with the digest, so a
// worker that was down does not send old news. One email a person a pass, however
// many items; each item and person is written down so nobody gets it twice.
import { sql } from "drizzle-orm";
import type { Tx } from "@tendline/db";
import type { EmailAdapter } from "@tendline/adapter-email";
import { contentNew, mailLanguage, sendMail, type MailBrand } from "@tendline/mail";

export interface ContentEmailOptions {
  brand: MailBrand;
  /** The portal's address for this agency: "https://portal.tk.example.org". */
  portal: string;
}

/** Sends the emails and writes them down. Returns how many emails went out. */
export async function sendContentEmails(tx: Tx, email: EmailAdapter, opts: ContentEmailOptions): Promise<number> {
  // The portal shows a contact the items for their kind of contact (portal.ts audiencesOf): facility, else family.
  const people = await tx.execute<{ user_id: string; to: string; language: string | null; items: string[] }>(sql`
    select k.user_id, min(k.email) as to, min(k.language) as language, array_agg(distinct i.id::text) as items
    from app.content_items i
    join app.client_contacts k on k.user_id is not null and k.archived_at is null and k.email is not null
      and i.audience && array[case when k.relationship = 'facility' then 'facility' else 'family' end]::text[]
    where i.live_version is not null and i.archived_at is null
      and i.publish_at <= now() and i.publish_at > now() - interval '2 days'
      and (i.ends_at is null or i.ends_at > now())
      and not exists (select 1 from app.content_portal_notices n where n.item_id = i.id and n.user_id = k.user_id)
    group by k.user_id`);
  let sent = 0;
  for (const p of people) {
    // Not sent: nothing is written down, so the next pass tries again.
    const link = `${opts.portal.replace(/\/$/, "")}/documents#from-agency`;
    if (!(await sendMail(email, contentNew, { link }, { to: p.to, brand: opts.brand, language: mailLanguage(p.language) }))) continue;
    await tx.execute(sql`insert into app.content_portal_notices (item_id, user_id)
      select unnest(${`{${p.items.join(",")}}`}::uuid[]), ${p.user_id} on conflict do nothing`);
    sent += 1;
  }
  return sent;
}
