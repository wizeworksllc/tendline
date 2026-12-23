import { Badge, Card, CardBody, EmptyState, Heading, List, ListRow, MetadataItem, MetadataList } from "@wizeworks/silicaui-react";
import type { StaffDocument } from "@tendline/contracts";
import { ChevronRight, FileText, ListChecks } from "@tendline/ui/icons";
import { SettingsSection, Used } from "@tendline/ui/settings-parts";
import { SettingsPage } from "@/components/settings-page";
import { StateLabel, type Tone } from "@/components/state-label";
import { getWords } from "@/lib/lang";
import { signedIn } from "@/lib/session";
import { docState } from "@/lib/settings-pages";
import { getProfile } from "./data";
import { StepTick } from "./step-tick";

export async function generateMetadata() {
  return { title: (await getWords()).t.settings.profile };
}

/**
 * STAFF-05 to STAFF-07: how the office and colleagues see this person, the
 * files the office keeps on them, and their own onboarding steps. D-132: three
 * sections in one column, the settings menu beside them from 1024 px. The
 * office changes the details, so the values have no Edit.
 */
export default async function ProfilePage() {
  const [me, { documents, checklists, directory }, { t, terms, f }] = await Promise.all([signedIn(), getProfile(), getWords()]);
  const w = t.settings;
  const d = t.people.documents;
  const c = t.people.checklists;
  const listed = directory.items.find((p) => p.id === me.id);
  const none = <span className="text-secondary">{w.notSet}</span>;
  const states = { expired: { text: d.expired, tone: "error" }, expiring: { text: d.expiring, tone: "warning" }, current: { text: d.current, tone: "ok" } } as const satisfies Record<string, { text: string; tone: Tone }>;
  const expiry = (x: StaffDocument) => {
    const state = docState(x);
    return state ? states[state] : null;
  };

  return (
    <SettingsPage current="profile" title={w.profile} lede={w.profileText}>
      <SettingsSection id="details" title={w.details} lede={w.changeDetails}>
        <Card>
          <CardBody>
            <MetadataList>
              <MetadataItem label={t.people.directory.name}>{me.name}</MetadataItem>
              <MetadataItem label={w.role}>
                <Used value={[me.title, ...me.roles.map((r) => terms.staffRole[r])].filter((x, i, all) => x && all.indexOf(x) === i).join(", ")} where={w.onPortal} />
              </MetadataItem>
              <MetadataItem label={w.email}><Used value={<span className="break-all">{me.email}</span>} where={w.toSignIn} /></MetadataItem>
              <MetadataItem label={w.phone}><Used value={listed?.phone ? f.phone(listed.phone) : none} where={w.inDirectory} /></MetadataItem>
              <MetadataItem label={w.region}><Used value={listed?.region ?? none} where={w.inDirectory} /></MetadataItem>
            </MetadataList>
          </CardBody>
        </Card>
      </SettingsSection>

      <SettingsSection id="documents" title={d.mineTitle} lede={d.mineLede}>
        <Card className="overflow-hidden">
          {documents.items.length ? (
            <List aria-labelledby="documents">
              {documents.items.map((x) => {
                const state = expiry(x);
                return (
                  <ListRow key={x.id} className="row-link-host min-h-16 items-center gap-3 px-4 py-3 md:px-5">
                    <FileText aria-hidden className="size-5 shrink-0 text-primary" />
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <a href={`/staff-documents/${x.id}/file`} target="_blank" rel="noopener" className="row-link font-semibold text-base-content no-underline">{x.title}</a>
                      <span className="text-sm text-secondary">
                        {[terms.staffDocumentKind[x.kind], x.expiresOn ? `${d.expires}: ${f.shortDay(x.expiresOn)}, ${x.expiresOn.slice(0, 4)}` : d.noExpiry].join(" · ")}
                      </span>
                    </span>
                    {state && <StateLabel {...state} />}
                    <ChevronRight aria-hidden className="size-4 shrink-0 text-secondary" />
                  </ListRow>
                );
              })}
            </List>
          ) : (
            <CardBody>
              <EmptyState size="sm" icon={<FileText aria-hidden />} title={d.none} description={d.noneMine} />
            </CardBody>
          )}
        </Card>
      </SettingsSection>

      <SettingsSection id="steps" title={c.mineTitle} lede={c.mineLede}>
        {checklists.lists.length === 0 ? (
          <Card>
            <CardBody>
              <EmptyState size="sm" icon={<ListChecks aria-hidden />} title={c.mineNone} description={c.mineNoneText} />
            </CardBody>
          </Card>
        ) : (
          checklists.lists.map((l) => (
            <Card key={l.list}>
              <CardBody className="gap-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <Heading level={3} size={6}>{terms.checklist[l.list]}</Heading>
                  <Badge variant="soft" color={l.done === l.items.length ? "success" : undefined}>{c.progress(l.done, l.items.length)}</Badge>
                </div>
                <List>
                  {l.items.map((i) => (
                    <ListRow key={i.id} className="items-start gap-3 px-0">
                      <StepTick itemId={i.id} title={i.title} done={i.done !== null} disabled={!i.canTick} />
                      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span>{i.title}</span>
                        <span className="text-sm text-secondary">
                          {i.done
                            ? i.done.by
                              ? c.doneBy(i.done.by.id === me.id ? c.you : i.done.by.name, f.shortDay(i.done.at.slice(0, 10)))
                              : c.doneAt(f.shortDay(i.done.at.slice(0, 10)))
                            : i.canTick
                              ? terms.checklistWho[i.who]
                              : c.officeTicks}
                        </span>
                      </span>
                    </ListRow>
                  ))}
                </List>
              </CardBody>
            </Card>
          ))
        )}
      </SettingsSection>
    </SettingsPage>
  );
}
