import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardBody, EmptyState, Table } from "@wizeworks/silicaui-react";
import type { ClientDiagnoses } from "@tendline/contracts";
import { ClipboardCheck } from "@tendline/ui/icons";
import { getFacilities } from "@/app/community-partners/data";
import { listRegionalCenters } from "@/app/regional-centers/data";
import { Definitions, EmptyWithHint, Muted } from "@/components/definitions";
import { MaskedUci } from "@/components/masked-uci";
import { TabLede } from "@/components/tab-lede";
import { ageOn } from "@/lib/format";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { readerToday } from "@/lib/zone";
import { coordinatorRows, HomeAddress, SECTION_LINK, SectionHead } from "../../client-record";
import { getClient, getDiagnoses } from "../../data";
import { CoordinatorDialog, EditProfileDialog, RemovePlaceDialog } from "../../dialogs";
import { DiagnosisDialog, RemoveDiagnosisButton } from "./diagnosis-dialogs";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.clients.profile.pageTitle };
}

/** CLIENT-09: all the record knows about the person in one place, with their diagnoses. */
export default async function ClientProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const can = await rights();
  const [client, diagnoses, centers, partners, today, { t, terms, f }] = await Promise.all([
    getClient(id),
    can.see.diagnoses ? getDiagnoses(id) : null,
    listRegionalCenters(),
    getFacilities(),
    readerToday(),
    getWords(),
  ]);
  if (!client || client.crisisOnly) notFound();
  const w = t.clients.profile;
  const r = t.clients.record;
  const k = t.clients.field;

  return (
    <div className="flex flex-col gap-6">
      <TabLede text={w.lede}>
        {/* PLAT-03: who opened or changed this record. */}
        {can.see.auditLog && <Link href={`/settings/audit-log?client=${client.id}&days=90`} className={SECTION_LINK}>{r.whoOpened}</Link>}
      </TabLede>

      {diagnoses && <Diagnoses clientId={client.id} list={diagnoses} canEdit={can.diagnoses && client.status !== "discharged"} />}

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2 xl:grid-cols-3">
        <section aria-labelledby="about" className="flex min-w-0 flex-col gap-3">
          <SectionHead id="about" title={w.about}>
            {can.clientEdit && (
              <EditProfileDialog
                client={client}
                centers={centers.filter((c) => c.active || c.id === client.regionalCenter.id).map((c) => ({ id: c.id, label: c.shortName ?? c.name }))}
                facilities={partners.items.filter((p) => p.active || p.id === client.facility?.id).map((p) => ({ id: p.id, name: p.name }))}
              />
            )}
          </SectionHead>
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
        </section>

        <section aria-labelledby="home" className="flex min-w-0 flex-col gap-3">
          <SectionHead id="home" title={w.home} />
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
                        {can.clientEdit && <RemovePlaceDialog clientId={client.id} place={p} />}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <EmptyWithHint value={t.common.none} hint={r.placesHint} />
                ),
              ],
            ]}
          />
        </section>

        <div className="flex min-w-0 flex-col gap-6">
          <section aria-labelledby="services" className="flex flex-col gap-3">
            <SectionHead id="services" title={w.services} />
            <Definitions
              layout="stack"
              rows={[
                [k.regionalCenter, client.regionalCenter.name],
                [k.services, client.services.map((s) => terms.serviceLong[s]).join(", ") || <Muted>{t.common.none}</Muted>],
                [k.bcba, client.bcba?.name ?? <Muted>{k.notAssigned}</Muted>],
              ]}
            />
          </section>
          <section aria-labelledby="coordinator" className="flex flex-col gap-3">
            <SectionHead id="coordinator" title={r.coordinator}>
              {can.clientEdit && <CoordinatorDialog client={client} />}
            </SectionHead>
            <Definitions layout="stack" rows={await coordinatorRows(client)} />
          </section>
        </div>
      </div>
    </div>
  );
}

async function Diagnoses({ clientId, list, canEdit }: { clientId: string; list: ClientDiagnoses; canEdit: boolean }) {
  const { t, f } = await getWords();
  const w = t.clients.profile;
  const unset = <span className="text-secondary">{t.clients.field.notSet}</span>;
  return (
    <section aria-labelledby="diagnoses" className="flex flex-col gap-3">
      <SectionHead id="diagnoses" title={w.diagnoses}>{canEdit && <DiagnosisDialog clientId={clientId} />}</SectionHead>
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
    </section>
  );
}
