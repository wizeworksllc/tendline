import { Card, CardBody, Heading, MetadataItem, MetadataList, Table } from "@wizeworks/silicaui-react";
import type { Authorization, ClientDetail, RenewalDraft, RenewalRequest } from "@tendline/contracts";
import { Download } from "@tendline/ui/icons";
import { StateLabel, type Tone } from "@/components/state-label";
import { getWords } from "@/lib/lang";
import { readerZone } from "@/lib/zone";
import { RenewalDayDialog, RenewalRequestDialog } from "../dialogs";

const TONE: Record<RenewalRequest["status"], Tone> = { draft: "warning", sent: "waiting", answered: "ok" };

/** Where a request stands, in words: "Draft, not sent", "Sent Mar 2 by Renata Alvarez", "Answered Mar 20". */
async function statusText(r: RenewalRequest): Promise<string> {
  const { t, terms, f } = await getWords();
  const w = t.clients.renewal;
  if (r.status === "answered" && r.answeredOn) return w.answered(f.dateShort(r.answeredOn));
  if (r.status !== "draft" && r.sentOn) return w.sent(f.dateShort(r.sentOn), r.sentBy?.name ?? null);
  return terms.renewalRequestStatus[r.status];
}

/**
 * AUTH-06, D-54: the renewal request for one authorization. What it asks for,
 * why, who it goes to and where it stands, with the next step. Tendline never
 * emails it: staff download the PDF, send it through the Regional Center's own
 * channel and mark it sent. Earlier requests stay below as history.
 */
export async function RenewalPanel({
  client,
  auth,
  start,
  canWrite,
}: {
  client: ClientDetail;
  auth: Authorization;
  /** The suggestion a new request starts from; null when the reader can't write one. */
  start: RenewalDraft | null;
  canWrite: boolean;
}) {
  const { t, f } = await getWords();
  const w = t.clients.renewal;
  const center = client.regionalCenter.shortName ?? client.regionalCenter.name;
  const [newest, ...earlier] = auth.renewalRequests;
  const file = (r: RenewalRequest) => `/clients/${client.id}/authorizations/${auth.id}/renewal/${r.id}`;
  // D-26: the day a request was written, on the reader's clock.
  const zone = await readerZone();
  const writtenOn = (iso: string) => new Date(iso).toLocaleDateString("en-CA", zone ? { timeZone: zone } : undefined);
  const coordinator = client.coordinatorName ? `${client.coordinatorName}, ${center}` : null;

  return (
    <Card id={`renewal-${auth.id}`} className="card-table scroll-mt-6">
      <CardBody className="gap-4">
        <Heading level={2} size={5}>{w.title(auth.number)}</Heading>
        {newest ? (
          <MetadataList>
            <MetadataItem label={w.askFor}>{w.askValue(f.units(newest.units, auth.service.unit), f.dateShort(newest.startDate), f.dateShort(newest.endDate))}</MetadataItem>
            <MetadataItem label={w.why}><span className="whitespace-pre-line">{newest.reason}</span></MetadataItem>
            <MetadataItem label={w.coordinator}>{coordinator ?? <span className="text-secondary">{w.noCoordinator}</span>}</MetadataItem>
            <MetadataItem label={w.status}><StateLabel text={await statusText(newest)} tone={TONE[newest.status]} /></MetadataItem>
          </MetadataList>
        ) : (
          <p className="text-secondary">{w.none}</p>
        )}

        {canWrite && (
          <div className="flex flex-wrap gap-2.5">
            {!newest && <RenewalRequestDialog clientId={client.id} auth={auth} center={center} draft={null} start={start} label={w.write} primary />}
            {newest?.status === "draft" && <RenewalDayDialog clientId={client.id} authId={auth.id} requestId={newest.id} step="sent" center={center} />}
            {newest && newest.status !== "answered" && (
              <a href={file(newest)} className="btn" download>
                <Download aria-hidden />
                {w.download}
              </a>
            )}
            {newest?.status === "draft" && <RenewalRequestDialog clientId={client.id} auth={auth} center={center} draft={newest} start={start} label={w.edit} />}
            {newest?.status === "sent" && <RenewalDayDialog clientId={client.id} authId={auth.id} requestId={newest.id} step="answered" center={center} />}
            {newest?.status === "answered" && <RenewalRequestDialog clientId={client.id} auth={auth} center={center} draft={null} start={start} label={w.writeNew} />}
          </div>
        )}
        {canWrite && (!newest || newest.status === "draft") && <p className="max-w-prose text-sm text-secondary">{w.howToSend(center)}</p>}

        {earlier.length > 0 && (
          <div className="flex flex-col gap-2 @container">
            <Heading level={3} size={6}>{w.history}</Heading>
            <Table size="sm" stack="lg">
              <thead>
                <tr>
                  <th scope="col">{w.written}</th>
                  <th scope="col">{w.askFor}</th>
                  <th scope="col">{w.status}</th>
                </tr>
              </thead>
              <tbody>
                {await Promise.all(
                  earlier.map(async (r) => (
                    <tr key={r.id}>
                      <th scope="row" className="font-normal">{w.writtenBy(f.dateShort(writtenOn(r.requestedAt)), r.requestedBy?.name ?? null)}</th>
                      <td data-label={w.askFor}>{w.askValue(f.units(r.units, auth.service.unit), f.dateShort(r.startDate), f.dateShort(r.endDate))}</td>
                      <td data-label={w.status}>{await statusText(r)}</td>
                    </tr>
                  )),
                )}
              </tbody>
            </Table>
          </div>
        )}
      </CardBody>
    </Card>
  );
}
