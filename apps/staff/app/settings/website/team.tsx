"use client";

import { Avatar, Button, Card, CardBody } from "@wizeworks/silicaui-react";
import type { WebsiteTeamMember } from "@tendline/contracts";
import { initials } from "@tendline/ui";
import { ChoiceField, FormDialog, TextField } from "@/components/form-dialog";
import { RemoveButton } from "@/components/remove-button";
import { removeTeamMember, saveTeamMember } from "./actions";
import { UploadImageDialog } from "./images";

const PORTRAIT_SHAPE = "A photo of this person on their own, with their face clear. It is cut square.";

/** WEB-09: the title in both languages and the place, for adding a person or changing one. */
function TeamFields({ member, values }: { member: WebsiteTeamMember | null; values: Record<string, string> | null }) {
  return (
    <>
      <TextField label="Public title in English" name="titleEn" defaultValue={values?.titleEn ?? member?.title.en} maxLength={80} required hint="What families see under the name: BCBA · English and Spanish" />
      <TextField label="Public title in Spanish" name="titleEs" defaultValue={values?.titleEs ?? member?.title.es} maxLength={80} required />
      <TextField
        label="Place on the website"
        name="position"
        defaultValue={values?.position ?? String(member?.position ?? 1)}
        inputMode="numeric"
        maxLength={2}
        hint="1 is first. People with the same number are in name order."
      />
    </>
  );
}

/** WEB-09: add a person to the website from the active staff not yet on it. */
export function AddTeamMemberDialog({ candidates }: { candidates: { id: string; name: string; title: string }[] }) {
  if (candidates.length === 0) return null;
  const options = Object.fromEntries(candidates.map((c) => [c.id, `${c.name} · ${c.title}`]));
  return (
    <FormDialog
      trigger={<Button size="sm">Add a person</Button>}
      title="Show a person on the website"
      description="Their name and public title show on the home page. Add their portrait next."
      action={saveTeamMember.bind(null, null)}
      submitLabel="Show on website"
    >
      {(v) => (
        <>
          <ChoiceField label="Staff member" name="staffId" options={options} defaultValue={v?.staffId ?? candidates[0]!.id} />
          <TeamFields member={null} values={v} />
        </>
      )}
    </FormDialog>
  );
}

/** WEB-09: one person on the website, with their portrait and the buttons to change it. */
export function TeamMemberCard({ member }: { member: WebsiteTeamMember }) {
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
            <span className="text-sm">{member.title.en}</span>
            <span lang="es" className="text-sm text-secondary">{member.title.es}</span>
            <span className="text-sm text-secondary">{`Place ${member.position}${member.portrait ? "" : " · No portrait yet: the website shows initials"}`}</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <UploadImageDialog
              url={`/settings/website/team/${member.staffId}/portrait`}
              name={`portrait of ${member.name}`}
              kind="portrait"
              shape={PORTRAIT_SHAPE}
              replacing={Boolean(member.portrait)}
            />
            <FormDialog
              trigger={<Button size="sm" variant="ghost">Edit</Button>}
              title={`Edit ${member.name} on the website`}
              action={saveTeamMember.bind(null, member.staffId)}
              submitLabel="Save"
            >
              {(v) => <TeamFields member={member} values={v} />}
            </FormDialog>
            <RemoveButton
              label="Take off"
              title={`Take ${member.name} off the website?`}
              confirmLabel="Take off website"
              pendingLabel="Taking off…"
              cancelLabel={`Keep ${member.name}`}
              impact={async () => ({
                lines: [
                  { tone: "main", result: "Their name, title and portrait come off the website at once", detail: "Their staff record does not change" },
                  { tone: "none", result: "The portrait is deleted", detail: "To show them again, add them and upload it again" },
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
