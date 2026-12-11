"use client";

import { useState, useTransition } from "react";
import { Badge, Button, Card, CardBody, Switch } from "@wizeworks/silicaui-react";
import { JOB_AREA_MAX, JOB_DESCRIPTION_MAX, JOB_SCHEDULES, JOB_TITLE_MAX, MAX_JOB_OPENINGS, type JobOpening } from "@tendline/contracts";
import { ChoiceField, FormDialog, TextAreaField, TextField } from "@/components/form-dialog";
import { RemoveButton } from "@/components/remove-button";
import { words } from "@/lib/words";
import { removeRole, saveRole, setRoleOpen } from "./actions";

const SCHEDULES = Object.fromEntries(JOB_SCHEDULES.map((s) => [s, words.jobSchedule[s]]));

/** WEB-11: a role's fields, for adding one or changing one. */
function RoleFields({ role, values }: { role: JobOpening | null; values: Record<string, string> | null }) {
  const v = (key: string, saved: string | null | undefined) => values?.[key] ?? saved ?? "";
  return (
    <>
      <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
        <TextField label="Job title in English" name="titleEn" defaultValue={v("titleEn", role?.title.en)} maxLength={JOB_TITLE_MAX} required />
        <TextField label="Job title in Spanish" name="titleEs" defaultValue={v("titleEs", role?.title.es)} maxLength={JOB_TITLE_MAX} required />
        <TextField label="Area in English" name="areaEn" defaultValue={v("areaEn", role?.area.en)} maxLength={JOB_AREA_MAX} required hint="Where the work is: Fresno and Madera counties" />
        <TextField label="Area in Spanish" name="areaEs" defaultValue={v("areaEs", role?.area.es)} maxLength={JOB_AREA_MAX} required />
      </div>
      <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
        <ChoiceField label="Schedule" name="schedule" options={SCHEDULES} defaultValue={v("schedule", role?.schedule ?? "full_time")} />
        <TextField label="Place on the page" name="position" defaultValue={v("position", String(role?.position ?? 1))} inputMode="numeric" maxLength={2} hint="1 is first" />
      </div>
      <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
        <TextAreaField label="Description in English" name="descriptionEn" defaultValue={v("descriptionEn", role?.description.en)} maxLength={JOB_DESCRIPTION_MAX} required rows={7} hint="What the job is and who fits it. A blank line starts a new paragraph." />
        <TextAreaField label="Description in Spanish" name="descriptionEs" defaultValue={v("descriptionEs", role?.description.es)} maxLength={JOB_DESCRIPTION_MAX} required rows={7} />
      </div>
      <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
        <TextField label="Apply by email" name="applyEmail" type="email" defaultValue={v("applyEmail", role?.applyEmail)} hint="Leave both blank to use your public email, then your main phone" />
        <TextField label="Or apply online" name="applyUrl" defaultValue={v("applyUrl", role?.applyUrl)} hint="Your hiring site's page for this role, starting https://" />
      </div>
    </>
  );
}

/** One role: its title, where and how much, open or closed, and the buttons to change it. */
function RoleRow({ role }: { role: JobOpening }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const title = role.title.en;
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-base-300 py-4 first:border-t-0">
      <span className="flex min-w-0 flex-[1_1_18rem] flex-col gap-0.5">
        <span className="flex flex-wrap items-center gap-2">
          <span className={`font-semibold ${role.open ? "" : "text-secondary"}`}>{title}</span>
          {!role.open && <Badge size="sm" variant="soft" color="neutral">Closed</Badge>}
        </span>
        <span className="text-sm text-secondary">{`${role.area.en} · ${words.jobSchedule[role.schedule]} · Place ${role.position}`}</span>
        {error && <span role="alert" className="text-sm text-error">{error}</span>}
      </span>
      <span className="flex items-center gap-1">
        <FormDialog trigger={<Button size="sm" variant="ghost">Edit</Button>} title={`Edit ${title}`} action={saveRole.bind(null, role.id)} submitLabel="Save" size="lg">
          {(v) => <RoleFields role={role} values={v} />}
        </FormDialog>
        <RemoveButton
          label="Remove"
          title={`Remove ${title}?`}
          confirmLabel="Remove role"
          pendingLabel="Removing…"
          cancelLabel="Keep the role"
          impact={async () => ({
            lines: [
              { tone: "main", result: "It comes off your careers page at once", detail: "To keep it for next time, close it instead" },
              { tone: "none", result: "The role and its words are deleted", detail: "This cannot be undone" },
            ],
            error: null,
          })}
          remove={() => removeRole(role.id)}
        />
        <label className="ml-2 inline-flex min-w-20 items-center gap-2">
          <Switch
            color="primary"
            size="sm"
            aria-label={`${title} is open`}
            checked={role.open}
            disabled={pending}
            onCheckedChange={(next) => start(async () => setError(await setRoleOpen(role.id, next)))}
          />
          <span aria-hidden className={`text-sm ${role.open ? "" : "text-secondary"}`}>{role.open ? "Open" : "Closed"}</span>
        </label>
      </span>
    </li>
  );
}

/** WEB-11: the roles the agency is hiring for. An open role shows on the careers page at once. */
export function OpenRoles({ roles }: { roles: JobOpening[] }) {
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 id="open-roles">Open roles</h2>
          <p className="text-secondary">
            The jobs on your careers page. People apply by email or on your hiring site: Tendline keeps no applications. Close a role to keep it for next time.
          </p>
        </div>
        {roles.length < MAX_JOB_OPENINGS && (
          <FormDialog trigger={<Button size="sm">Add a role</Button>} title="Add a role" description="It shows on your careers page as soon as you save it." action={saveRole.bind(null, null)} submitLabel="Add role" size="lg">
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
        <p className="text-secondary">No roles yet. The careers section stays off your website until a role is open.</p>
      )}
    </>
  );
}
