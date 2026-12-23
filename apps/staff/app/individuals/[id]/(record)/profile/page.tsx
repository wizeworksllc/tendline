import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardBody, EmptyState, Table } from "@wizeworks/silicaui-react";
import type { ClientDiagnoses } from "@tendline/contracts";
import { ClipboardCheck } from "@tendline/ui/icons";
import { Definitions, EmptyWithHint, Muted } from "@/components/definitions";
import { MaskedUci } from "@/components/masked-uci";
import { RecordColumns, RecordSection } from "@/components/record-parts";
import { TabLede } from "@/components/tab-lede";
import { ageOn } from "@/lib/format";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { readerToday } from "@/lib/zone";
import { coordinatorRows, EDIT_LINK, HomeAddress, SECTION_LINK } from "../../../client-record";
import { getClient, getDiagnoses } from "../../../data";
import { CoordinatorDialog, RemovePlaceButton } from "../../../dialogs";
import { DiagnosisDialog, RemoveDiagnosisButton } from "./diagnosis-dialogs";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.clients.profile.pageTitle };
}

/**
 * CLIENT-09: all the record knows about the person in one place, with their
 * diagnoses. D-131: who they are and where they live in the main column, who
 * pays and coordinates beside it. Edit opens the profile's form page.
 */
export default async function ClientProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const can = await rights();
  const [client, diagnoses, today, { t, terms, f }] = await Promise.all([getClient(id), can.see.diagnoses ? getDiagnoses(id) : null, readerToday(), getWords()]);
  if (!client || client.crisisOnly) notFound();
  const w = t.clients.profile;
  const r = t.clients.record;
  const k = t.clients.field;
  const edit = can.clientEdit ? (
    <Link href={`/individuals/${client.id}/profile/edit`} className={EDIT_LINK} aria-label={t.clients.dialogs.editProfile}>
      {t.common.edit}
    </Link>
  ) : undefined;

  return (
    <div className="flex flex-col gap-page">
      <TabLede text={w.lede}>
        {/* PLAT-03: who opened or changed this record. */}
        {can.see.auditLog && <Link href={`/settings/audit-log?client=${client.id}&days=90`} className={SECTION_LINK}>{r.whoOpened}</Link>}
      </TabLede>

      <RecordColumns
        main={
          <>
            {diagnoses && <Diagnoses clientId={client.id} list={diagnoses} canEdit={can.diagnoses && client.status !== "discharged"} />}
            <RecordSection id="about" title={w.about} action={edit} card={false}>
              <Definitions
                layout="stack"
                rows={[
                  [w.fullName, `${client.firstName} ${client.lastName}`],
                  [w.goesBy, client.preferredName ?? <Muted>{k.notSet}</Muted>],
                  [k.dob, `${f.date(client.dob)} (${r.age(ageOn(client.dob, today))})`],
                  [k.uci, client.uci ? <MaskedUci uci={client.uci} /> : <Muted>{k.notSet}</Muted>],
                  [k.language, terms.language[client.language]],
                ]}
              />
            </RecordSection>
            <RecordSection id="home" title={w.home} card={false}>
              <Definitions
                layout="stack"
                rows={[
                  [k.address, <HomeAddress key="a" client={client} />],
                  [k.facility, client.facility?.name ?? <Muted>{t.common.none}</Muted>],
                  [
                    r.places,
                    client.places.length ? (
                      <ul className="flex flex-col items-start gap-2">
                        {client.places.map((p) => (
                          <li key={p.id} className="flex flex-col items-start gap-1">
                            <span>{p.name}</span>
                            <span className="text-xs text-secondary">{r.placeSaved(f.shortDay(p.savedOn), p.savedBy)}</span>
                            {can.clientEdit && <RemovePlaceButton clientId={client.id} place={p} />}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <EmptyWithHint value={t.common.none} hint={r.placesHint} />
                    ),
                  ],
                ]}
              />
            </RecordSection>
          </>
        }
        side={
          <>
            <RecordSection id="services" title={w.services} card={false}>
              <Definitions
                layout="stack"
                rows={[
                  [k.regionalCenter, client.regionalCenter.name],
                  [k.services, client.services.map((s) => terms.serviceLong[s]).join(", ") || <Muted>{t.common.none}</Muted>],
                  [k.bcba, client.bcba?.name ?? <Muted>{k.notAssigned}</Muted>],
                ]}
              />
            </RecordSection>
            <RecordSection id="coordinator" title={r.coordinator} action={can.clientEdit ? <CoordinatorDialog client={client} /> : undefined} card={false}>
              <Definitions layout="stack" rows={await coordinatorRows(client)} />
            </RecordSection>
          </>
        }
      />
    </div>
  );
}

async function Diagnoses({ clientId, list, canEdit }: { clientId: string; list: ClientDiagnoses; canEdit: boolean }) {
  const { t, f } = await getWords();
  const w = t.clients.profile;
  const unset = <span className="text-secondary">{t.clients.field.notSet}</span>;
  return (
    <RecordSection id="diagnoses" title={w.diagnoses} action={canEdit ? <DiagnosisDialog clientId={clientId} /> : undefined} card={false}>
      <Card>
        {list.items.length ? (
          <Table size="sm" stack="xl">
            <thead>
              <tr>
                <th scope="col">{w.diagnosis}</th>
                <th scope="col">{w.code}</th>
                <th scope="col">{w.diagnosedOn}</th>
                <th scope="col"><span className="sr-only">{t.clients.field.actions}</span></th>
              </tr>
            </thead>
            <tbody>
              {list.items.map((d) => (
                <tr key={d.id}>
                  <th scope="row">{d.name}</th>
                  <td data-label={w.code}>{d.code ? <span className="font-mono">{d.code}</span> : unset}</td>
                  <td data-label={w.diagnosedOn} className="whitespace-nowrap">{d.diagnosedOn ? f.date(d.diagnosedOn) : unset}</td>
                  <td className="whitespace-nowrap text-right">
                    {canEdit && (
                      <span className="flex justify-end gap-2">
                        <DiagnosisDialog clientId={clientId} diagnosis={d} />
                        <RemoveDiagnosisButton clientId={clientId} diagnosis={d} />
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <CardBody>
            <EmptyState size="sm" icon={<ClipboardCheck aria-hidden />} title={w.none} description={canEdit ? w.noneAdd : w.noneRead} />
          </CardBody>
        )}
      </Card>
    </RecordSection>
  );
}
