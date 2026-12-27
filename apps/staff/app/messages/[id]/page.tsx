import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SidePanelBody, SidePanelFoot, SidePanelRows, SidePanelSection } from "@tendline/ui/side-panel";
import { StateLabel } from "@/components/state-label";
import { ViewPanel } from "@/components/view-panel";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { getMessage } from "../data";
import { DoneButton, RemoveMessage } from "../message-actions";
import { messagePage, messageState } from "../messages";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.clients.messages.title };
}

/** WEB-16, D-160: one message whole, how to answer it, and its buttons, beside the list. The address holds only its id. */
export default async function MessagePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [m, can, { lang, t, terms, f }] = await Promise.all([getMessage(id), rights(), getWords()]);
  if (!m) notFound();
  const w = t.clients.messages;
  const state = messageState(m, lang);
  const when = (x: typeof m.receivedAt) => `${f.label(f.shortDay(x.day))}, ${f.clock(x.time)}`;
  const mail = m.email && `mailto:${m.email}`;
  const call = m.phone && `tel:${m.phone.replace(/[^\d+]/g, "")}`;
  return (
    <ViewPanel path={messagePage(m.id)} back="/messages" title={m.name} badge={<StateLabel text={state.text} tone={state.tone} />} sub={when(m.receivedAt)}>
      <SidePanelBody>
        <SidePanelSection first title={terms.messageTopic[m.topic]}>
          <p className="whitespace-pre-line break-words" lang={m.lang}>{m.body}</p>
        </SidePanelSection>
        <SidePanelSection title={w.answer}>
          <SidePanelRows
            rows={[
              { label: w.email, value: mail ? <a href={mail} className="link link-primary font-semibold break-all">{m.email}</a> : w.notGiven },
              { label: w.phone, value: call ? <a href={call} className="link link-primary font-semibold">{m.phone}</a> : w.notGiven },
              { label: w.wroteIn, value: terms.language[m.lang] },
            ]}
          />
        </SidePanelSection>
        {m.doneAt && <p className="text-sm text-secondary">{w.doneBy(m.doneBy, when(m.doneAt))}</p>}
      </SidePanelBody>
      <SidePanelFoot start={can.intake && <RemoveMessage id={m.id} name={m.name} />}>
        {call && <a href={call} className="btn">{w.call}</a>}
        {mail && <a href={mail} className="btn">{w.reply}</a>}
        {can.intake && <DoneButton id={m.id} done={m.doneAt !== null} />}
      </SidePanelFoot>
    </ViewPanel>
  );
}
