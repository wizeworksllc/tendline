import Link from "next/link";
import type { ReactNode } from "react";
import { Button, Card, CardBody, List, ListRow, MetadataItem, MetadataList } from "@wizeworks/silicaui-react";
import { MessagesSquare } from "@tendline/ui/icons";
import { person, personProfile } from "@/app/individuals/data";
import { CallRows, CallsCard } from "@/components/call-rows";
import { CardHead } from "@/components/card-head";
import { RecordColumns } from "@/components/record-parts";
import { addressText, allCalls } from "@/lib/individual";
import { getWords } from "@/lib/lang";

/** A label and its value; false for a fact this person does not have. */
type Row = [label: string, value: ReactNode] | false;

/** CLIENT-09, VISIT-23: who the person is. The age, never the birth date (VISIT-15). The office changes it. */
export default async function ProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [k, p, words] = await Promise.all([person(id), personProfile(id), getWords()]);
  const { t, f, terms } = words;
  const w = t.clients.profile;
  const at = k.facility;
  const livesThere = at?.type === "group_home" || at?.type === "supported_living";
  const none = <span className="text-secondary">{w.none}</span>;
  const place = at && (p.facilityOpen ? <Link href={`/community-partners/${at.id}`} className="link link-primary font-semibold">{at.name}</Link> : at.name);
  const home = addressText(k.home);
  const there = at ? addressText(at) : "";

  return (
    <RecordColumns
      side={
        <>
          <CallsCard title={t.visit.calls.title} rows={allCalls(k, words)} words={words} />
          {/* CLIENT-05: the team, to ring a colleague about them. */}
          <Card>
            <CardBody className="gap-1">
              <CardHead title={t.clients.visits.team(k.client.firstName)} />
              {p.team.length ? (
                <CallRows rows={p.team.map((x) => ({ key: x.id, name: x.name, who: terms.caseRole[x.role], phone: x.phone }))} words={words} />
              ) : (
                <p className="text-sm text-secondary">{t.clients.visits.noTeam}</p>
              )}
            </CardBody>
          </Card>
          <Card>
            <CardBody className="gap-2">
              <CardHead title={w.wrong} />
              <p className="text-sm text-secondary">{w.wrongText}</p>
              <Button render={<Link href="/conversations/new" />} className="self-start">
                <MessagesSquare aria-hidden />
                {w.tell}
              </Button>
            </CardBody>
          </Card>
        </>
      }
      main={
        <>
      {/* D-89: no card for a role that does not read diagnoses. */}
      {p.diagnoses && (
        <Card>
          <CardBody className="gap-1">
            <CardHead title={w.diagnoses} />
            {p.diagnoses.length === 0 && <p className="text-sm text-secondary">{w.noDiagnoses}</p>}
            <List>
              {p.diagnoses.map((d) => (
                <ListRow key={d.id} className="flex-col items-start gap-0 px-0 py-2.5">
                  <span className="font-semibold">{d.name}</span>
                  <span className="text-sm text-secondary">{[d.code, d.diagnosedOn && w.since(f.month(d.diagnosedOn.slice(0, 7)))].filter(Boolean).join(", ")}</span>
                </ListRow>
              ))}
            </List>
          </CardBody>
        </Card>
      )}
      <Facts
        title={w.about}
        rows={[
          [w.fullName, `${p.firstName} ${p.lastName}`],
          p.preferredName !== null && [w.goesBy, p.preferredName],
          [w.age, p.age],
          [w.language, terms.language[p.language]],
          [w.uci, p.uci ?? none],
        ]}
      />
      <Facts
        title={w.community}
        rows={[
          [w.lives, livesThere ? <span>{place}{there && `, ${there}`}</span> : home || none],
          livesThere && home !== "" && home !== there && [w.onFile, home],
          at !== null && !livesThere && [at.type === "other" ? t.clients.place : terms.facilityType[at.type], place],
          p.places.length > 0 && [w.places, p.places.join(", ")],
        ]}
      />
      <Facts
        title={w.services}
        rows={[
          [w.center, p.center.open ? <Link href={`/regional-centers/${p.center.id}`} className="link link-primary font-semibold">{p.center.name}</Link> : p.center.name],
          [w.coordinator, k.coordinator?.name ?? none],
          [w.servicesRow, p.services.map((s) => terms.serviceLong[s]).join(", ") || none],
          [w.bcba, k.bcba?.name ?? none],
        ]}
      />
        </>
      }
    />
  );
}

/** Pairs of labels and values on a card: side by side with room, stacked on a phone. */
function Facts({ title, rows }: { title: string; rows: Row[] }) {
  return (
    <Card className="@container">
      <CardBody className="gap-1">
        <CardHead title={title} />
        <MetadataList className={FACTS}>
          {rows.filter((r) => r !== false).map(([label, value]) => (
            <MetadataItem key={label} label={label}>{value}</MetadataItem>
          ))}
        </MetadataList>
      </CardBody>
    </Card>
  );
}

const FACTS =
  "grid-cols-[12rem_minmax(0,1fr)] gap-x-0 [&>dd]:text-start [&>dd>*]:items-start [&>dd>*]:text-start @max-md:grid-cols-1 @max-md:[&>dt]:border-b-0 @max-md:[&>dt]:pb-0.5 @max-md:[&>dd]:pt-0";
