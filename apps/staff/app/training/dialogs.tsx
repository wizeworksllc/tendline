"use client";

import { useId } from "react";
import { Button, Label, NativeSelect } from "@wizeworks/silicaui-react";
import type { CourseAssignee, StaffAssignee } from "@tendline/contracts";
import { Plus } from "@tendline/ui/icons";
import { ConfirmButton } from "@/components/confirm-button";
import { FormDialog } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { assignCourse, endAssignment } from "./actions";

/**
 * LMS-02: give the course to a client's contact who uses the family portal,
 * or (the office only) to a staff member, who takes it in this app.
 */
export function AssignDialog({ courseId, title, people, staff }: { courseId: string; title: string; people: CourseAssignee[]; staff: StaffAssignee[] }) {
  const { t: words, terms } = useWords();
  const t = words.visits.training;
  const id = useId();
  // One group per client, in the order the API sorted them (last name).
  const byClient = [...new Map(people.map((p) => [p.client.id, p.client.name])).entries()];
  return (
    <FormDialog
      trigger={
        <Button color="primary">
          <Plus aria-hidden />
          {t.give}
        </Button>
      }
      title={t.giveTitle(title)}
      description={
        staff.length ? t.giveTextStaff : t.giveTextFamily
      }
      action={assignCourse.bind(null, courseId)}
      submitLabel={t.giveCourse}
      size="sm"
    >
      {(v) => (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={id}>{t.person}</Label>
          <NativeSelect key={v?.person ?? ""} id={id} name="person" defaultValue={v?.person ?? ""} required>
            <option value="" disabled>
              {staff.length ? t.choosePerson : t.chooseContact}
            </option>
            {staff.length > 0 && (
              <optgroup label={t.staff}>
                {staff.map((s) => (
                  <option key={s.staffId} value={`staff:${s.staffId}`}>
                    {s.title ? `${s.name} · ${s.title}` : s.name}
                  </option>
                ))}
              </optgroup>
            )}
            {byClient.map(([clientId, client]) => (
              <optgroup key={clientId} label={client}>
                {people
                  .filter((p) => p.client.id === clientId)
                  .map((p) => (
                    <option key={p.contactId} value={`contact:${p.contactId}`}>
                      {p.name} · {terms.contactRelationship[p.relationship]}
                    </option>
                  ))}
              </optgroup>
            ))}
          </NativeSelect>
          <p className="text-sm text-secondary">
            {staff.length ? t.listedStaff : t.listedFamily}
          </p>
        </div>
      )}
    </FormDialog>
  );
}

/** Take the course back from one person. */
export function EndButton({ courseId, enrollmentId, name, finished }: { courseId: string; enrollmentId: string; name: string; finished: boolean }) {
  const t = useWords().t.visits.training;
  return (
    <ConfirmButton
      trigger={(open) => (
        <Button variant="ghost" size="sm" className="max-sm:min-h-11" onClick={open}>
          {t.takeBack}
        </Button>
      )}
      title={t.takeBackTitle(name)}
      lines={[
        { tone: "main", result: t.leaves, detail: t.cantOpen },
        { tone: "none", result: finished ? t.finishedStays : t.whatStays, detail: t.again },
      ]}
      confirmLabel={t.takeBack}
      pendingLabel={t.takingBack}
      cancelLabel={t.keep}
      run={() => endAssignment(courseId, enrollmentId)}
    />
  );
}
