"use client";

import { Avatar, Button, Card, CardBody } from "@wizeworks/silicaui-react";
import type { WebsiteTeamMember } from "@tendline/contracts";
import { initials } from "@tendline/ui";
import { ChoiceField, FormDialog, TextField } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { RemoveButton } from "@/components/remove-button";
import { removeTeamMember, saveTeamMember } from "./actions";
import { UploadImageDialog } from "./images";

/** WEB-09: the title in both languages and the place, for adding a person or changing one. */
function TeamFields({ member, values }: { member: WebsiteTeamMember | null; values: Record<string, string> | null }) {
  const { t } = useWords();
  const s = t.settings;
  const w = s.website.member;
  return (
    <>
      <TextField label={s.inEnglish(w.publicTitle)} name="titleEn" defaultValue={values?.titleEn ?? member?.title.en} maxLength={80} required hint={w.publicTitleHint} />
      <TextField label={s.inSpanish(w.publicTitle)} name="titleEs" defaultValue={values?.titleEs ?? member?.title.es} maxLength={80} required />
      <TextField
        label={w.place}
        name="position"
        defaultValue={values?.position ?? String(member?.position ?? 1)}
        inputMode="numeric"
        maxLength={2}
        hint={w.placeHint}
      />
    </>
  );
}

/** WEB-09: add a person to the website from the active staff not yet on it. */
export function AddTeamMemberDialog({ candidates }: { candidates: { id: string; name: string; title: string }[] }) {
  const { t } = useWords();
  const w = t.settings.website.member;
  if (candidates.length === 0) return null;
  const options = Object.fromEntries(candidates.map((c) => [c.id, `${c.name} · ${c.title}`]));
  return (
    <FormDialog
      trigger={<Button size="sm" className="max-sm:min-h-11 max-sm:px-4">{w.add}</Button>}
      title={w.addTitle}
      description={w.addText}
      action={saveTeamMember.bind(null, null)}
      submitLabel={w.show}
    >
      {(v) => (
        <>
          <ChoiceField label={w.staffMember} name="staffId" options={options} defaultValue={v?.staffId ?? candidates[0]!.id} />
          <TeamFields member={null} values={v} />
        </>
      )}
    </FormDialog>
  );
}

/** WEB-09: one person on the website, with their portrait and the buttons to change it. */
export function TeamMemberCard({ member }: { member: WebsiteTeamMember }) {
  const { t } = useWords();
  const w = t.settings.website.member;
  return (
    <Card>
      <CardBody className="flex-row items-start gap-4">
        {member.portrait ? (
          <img src={member.portrait.src} alt={member.name} className="size-20 shrink-0 rounded-box object-cover" />
        ) : (
          <Avatar size="lg" shape="rounded" aria-hidden>{initials(null, member.name)}</Avatar>
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="flex flex-col gap-0.5">
            <h3 className="truncate">{member.name}</h3>
            <span lang="en" className="text-sm">{member.title.en}</span>
            <span lang="es" className="text-sm text-secondary">{member.title.es}</span>
            <span className="text-sm text-secondary">{w.placed(member.position, Boolean(member.portrait))}</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <UploadImageDialog
              url={`/settings/website/team/${member.staffId}/portrait`}
              the={w.portraitOf(member.name)}
              kind="portrait"
              shape={w.portraitShape}
              replacing={Boolean(member.portrait)}
            />
            <FormDialog
              trigger={<Button size="sm" variant="ghost" className="max-sm:min-h-11">{t.common.edit}</Button>}
              title={w.editTitle(member.name)}
              action={saveTeamMember.bind(null, member.staffId)}
              submitLabel={t.common.save}
            >
              {(v) => <TeamFields member={member} values={v} />}
            </FormDialog>
            <RemoveButton
              label={w.takeOff}
              title={w.takeOffTitle(member.name)}
              confirmLabel={w.takeOffConfirm}
              pendingLabel={w.takingOff}
              cancelLabel={w.keep(member.name)}
              impact={async () => ({
                lines: [
                  { tone: "main", result: w.offNow, detail: w.recordStays },
                  { tone: "none", result: w.portraitDeleted, detail: w.showAgain },
                ],
                error: null,
              })}
              remove={() => removeTeamMember(member.staffId)}
            />
          </div>
        </div>
      </CardBody>
    </Card>
  );
}
