import { CallsSection } from "@/components/call-rows";
import { Facts } from "@/components/facts";
import { phoneRow, whyRow } from "@/components/place-parts";
import { centerAt, PlaceLists } from "@/components/place-record";
import { OwedLogs } from "@/components/record-lists/record-lists";
import { RecordColumns, RecordSection } from "@/components/record-parts";
import type { CallRow } from "@/lib/individual";
import { getWords } from "@/lib/lang";
import { myCenter } from "@/lib/my-places";

/**
 * VISIT-18 (D-91), D-161: one Regional Center: the newest rows of its lists,
 * beside who to call (its contact, then the Service Coordinators of this
 * person's individuals) and its details. On a phone who to call comes first.
 */
export default async function CenterOverviewPage({ params }: { params: Promise<{ id: string }> }) {
  const [center, words] = await Promise.all([myCenter((await params).id), getWords()]);
  const { t } = words;
  const w = t.places;
  const at = centerAt(center.id);
  const { contact } = center;
  const calls: CallRow[] = [
    ...(contact.phone ? [contact.name ? { key: "center", name: contact.name, who: center.shortName ?? center.name, phone: contact.phone } : { key: "center", name: center.name, who: t.visit.calls.desk, phone: contact.phone, place: true as const }] : []),
    ...center.coordinators.map((p) => ({ key: p.name, name: p.name, who: t.clients.profile.coordinator, phone: p.phone, email: p.email })),
  ];
  return (
    <>
      <RecordColumns
        sideFirst
        main={<PlaceLists at={at} people={center.clients} words={words} />}
        side={
          <>
            <CallsSection rows={calls} words={words} />
            <RecordSection id="details" title={w.details} card={false}>
              <Facts rows={[phoneRow(contact.phone, contact.name ?? center.name, words), center.counties.length > 0 && [w.counties, center.counties.join(", ")], whyRow(center, words)]} />
            </RecordSection>
          </>
        }
      />
      <OwedLogs scope={at.scope} logsHref={`${at.base}/service-logs`} />
    </>
  );
}
