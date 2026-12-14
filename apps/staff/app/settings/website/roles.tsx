"use client";

import { useState, useTransition } from "react";
import { Badge, Button, Card, CardBody, Heading, Switch } from "@wizeworks/silicaui-react";
import { JOB_AREA_MAX, JOB_DESCRIPTION_MAX, JOB_SCHEDULES, JOB_TITLE_MAX, MAX_JOB_OPENINGS, type JobOpening } from "@tendline/contracts";
import { ChoiceField, FormDialog, TextAreaField, TextField } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { RemoveButton } from "@/components/remove-button";
import { removeRole, saveRole, setRoleOpen } from "./actions";

/** WEB-11: a role's fields, for adding one or changing one. */
function RoleFields({ role, values }: { role: JobOpening | null; values: Record<string, string> | null }) {
  const { t, terms } = useWords();
  const s = t.settings;
  const w = s.website.role;
  const schedules = Object.fromEntries(JOB_SCHEDULES.map((x) => [x, terms.jobSchedule[x]]));
  const v = (key: string, saved: string | null | undefined) => values?.[key] ?? saved ?? "";
  return (
    <>
      <div className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
        <TextField label={s.inEnglish(w.jobTitle)} name="titleEn" defaultValue={v("titleEn", role?.title.en)} maxLength={JOB_TITLE_MAX} required />
        <TextField label={s.inSpanish(w.jobTitle)} name="titleEs" defaultValue={v("titleEs", role?.title.es)} maxLength={JOB_TITLE_MAX} required />
        <TextField label={s.inEnglish(w.area)} name="areaEn" defaultValue={v("areaEn", role?.area.en)} maxLength={JOB_AREA_MAX} required hint={w.areaHint} />
        <TextField label={s.inSpanish(w.area)} name="areaEs" defaultValue={v("areaEs", role?.area.es)} maxLength={JOB_AREA_MAX} required />
      </div>
      <div className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
        <ChoiceField label={w.schedule} name="schedule" options={schedules} defaultValue={v("schedule", role?.schedule ?? "full_time")} />
        <TextField label={w.place} name="position" defaultValue={v("position", String(role?.position ?? 1))} inputMode="numeric" maxLength={2} hint={w.placeHint} />
      </div>
      <div className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
        <TextAreaField label={s.inEnglish(w.description)} name="descriptionEn" defaultValue={v("descriptionEn", role?.description.en)} maxLength={JOB_DESCRIPTION_MAX} required rows={7} hint={w.descriptionHint} />
        <TextAreaField label={s.inSpanish(w.description)} name="descriptionEs" defaultValue={v("descriptionEs", role?.description.es)} maxLength={JOB_DESCRIPTION_MAX} required rows={7} />
      </div>
      <div className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
        <TextField label={w.applyEmail} name="applyEmail" type="email" defaultValue={v("applyEmail", role?.applyEmail)} hint={w.applyEmailHint} />
        <TextField label={w.applyUrl} name="applyUrl" defaultValue={v("applyUrl", role?.applyUrl)} hint={w.applyUrlHint} />
      </div>
    </>
  );
}

/** One role: its title, where and how much, open or closed, and the buttons to change it. */
function RoleRow({ role }: { role: JobOpening }) {
  const { lang, t, terms } = useWords();
  const s = t.settings;
  const w = s.website.role;
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  // The role in the reader's language: the agency writes both.
  const title = role.title[lang];
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-base-300 py-4 first:border-t-0">
      <span className="flex min-w-0 flex-[1_1_18rem] flex-col gap-0.5">
        <span className="flex flex-wrap items-center gap-2">
          <span className={`font-semibold ${role.open ? "" : "text-secondary"}`}>{title}</span>
          {!role.open && <Badge size="sm" variant="soft" color="neutral">{w.closed}</Badge>}
        </span>
        <span className="text-sm text-secondary">{w.line(role.area[lang], terms.jobSchedule[role.schedule], role.position)}</span>
        {error && <span role="alert" className="text-sm text-error">{error}</span>}
      </span>
      <span className="flex items-center gap-1">
        <FormDialog trigger={<Button size="sm" className="max-sm:min-h-11">{t.common.edit}</Button>} title={s.editNamed(title)} action={saveRole.bind(null, role.id)} submitLabel={t.common.save} size="lg">
          {(v) => <RoleFields role={role} values={v} />}
        </FormDialog>
        <RemoveButton
          label={t.common.remove}
          title={s.removeNamed(title)}
          confirmLabel={w.removeRole}
          pendingLabel={s.removing}
          cancelLabel={w.keepRole}
          impact={async () => ({
            lines: [
              { tone: "main", result: w.offNow, detail: w.closeInstead },
              { tone: "none", result: w.deleted, detail: w.cannotUndo },
            ],
            error: null,
          })}
          remove={() => removeRole(role.id)}
        />
        <label className="ml-2 inline-flex min-w-20 items-center gap-2">
          <Switch
            color="primary"
            size="sm"
            aria-label={w.isOpen(title)}
            checked={role.open}
            disabled={pending}
            onCheckedChange={(next) => start(async () => setError(await setRoleOpen(role.id, next)))}
          />
          <span aria-hidden className={`text-sm ${role.open ? "" : "text-secondary"}`}>{role.open ? w.open : w.closed}</span>
        </label>
      </span>
    </li>
  );
}

/** WEB-11: the roles the agency is hiring for. An open role shows on the careers page at once. */
export function OpenRoles({ roles }: { roles: JobOpening[] }) {
  const { t } = useWords();
  const w = t.settings.website.role;
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <Heading level={2} size={5} id="open-roles">{w.heading}</Heading>
          <p className="text-secondary">{w.text}</p>
        </div>
        {roles.length < MAX_JOB_OPENINGS && (
          <FormDialog trigger={<Button size="sm" className="max-sm:min-h-11 max-sm:px-4">{w.add}</Button>} title={w.add} description={w.addText} action={saveRole.bind(null, null)} submitLabel={w.addRole} size="lg">
            {(v) => <RoleFields role={null} values={v} />}
          </FormDialog>
        )}
      </div>
      {roles.length > 0 ? (
        <Card>
          <CardBody className="gap-0 px-5 py-1 sm:px-6">
            <ul>
              {roles.map((r) => (
                <RoleRow key={r.id} role={r} />
              ))}
            </ul>
          </CardBody>
        </Card>
      ) : (
        <p className="text-secondary">{w.none}</p>
      )}
    </>
  );
}
